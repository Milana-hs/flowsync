package engine

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/flowsync/backend/pkg/config"
	"github.com/flowsync/backend/pkg/database"
	"github.com/flowsync/backend/pkg/logger"
)

// CopyEngine is the main orchestrator. It polls master accounts and executes copies.
type CopyEngine struct {
	cfg    *config.Config
	placer *OrderPlacer
	ticker *time.Ticker
	done   chan struct{}
}

func NewCopyEngine(cfg *config.Config) *CopyEngine {
	return &CopyEngine{
		cfg:    cfg,
		placer: NewOrderPlacer(cfg),
		done:   make(chan struct{}),
	}
}

// Start begins polling all active masters every 3 seconds.
func (e *CopyEngine) Start(ctx context.Context) {
	e.ticker = time.NewTicker(3 * time.Second)
	logger.Info("[engine] Copy engine started")
	go func() {
		for {
			select {
			case <-e.ticker.C:
				e.poll(ctx)
			case <-e.done:
				return
			case <-ctx.Done():
				return
			}
		}
	}()
}

func (e *CopyEngine) Stop() {
	close(e.done)
	if e.ticker != nil {
		e.ticker.Stop()
	}
	logger.Info("[engine] Copy engine stopped")
}

// poll fetches recent master orders from Alpaca and triggers copies.
func (e *CopyEngine) poll(ctx context.Context) {
	// Get all active masters with a linked broker account
	rows, err := database.DB.QueryContext(ctx,
		`SELECT mt.id, mt.name, ba.id, ba.is_paper
		 FROM master_traders mt
		 JOIN broker_accounts ba ON ba.id = mt.broker_account_id
		 WHERE mt.is_active = true AND ba.is_active = true`)
	if err != nil {
		logger.Errorf("[engine] poll masters: %v", err)
		return
	}
	defer rows.Close()

	type masterRow struct {
		masterID  string
		masterName string
		baID      string
		isPaper   bool
	}
	var masters []masterRow
	for rows.Next() {
		var m masterRow
		if err := rows.Scan(&m.masterID, &m.masterName, &m.baID, &m.isPaper); err == nil {
			masters = append(masters, m)
		}
	}

	for _, m := range masters {
		e.processMaster(ctx, m.masterID, m.baID, m.isPaper)
	}
}

// processMaster polls Alpaca for the master's recent filled orders and processes unseen ones.
func (e *CopyEngine) processMaster(ctx context.Context, masterID, brokerAccountID string, isPaper bool) {
	key, secret, err := getCredentials(ctx, brokerAccountID)
	if err != nil {
		logger.Errorf("[engine] credentials for %s: %v", masterID, err)
		return
	}

	orders, err := fetchFilledOrders(key, secret, isPaper, e.cfg)
	if err != nil {
		logger.Errorf("[engine] fetch orders for master %s: %v", masterID, err)
		return
	}

	for _, order := range orders {
		// Check if we've already processed this order
		var exists bool
		database.DB.QueryRowContext(ctx,
			"SELECT EXISTS(SELECT 1 FROM trade_signals WHERE alpaca_order_id=$1)", order["id"],
		).Scan(&exists)
		if exists {
			continue
		}

		// Save trade signal
		var signalID string
		qty, _ := parseFloat(order["qty"])
		price, _ := parseFloat(order["filled_avg_price"])
		err := database.DB.QueryRowContext(ctx,
			`INSERT INTO trade_signals (master_trader_id, symbol, side, quantity, price, alpaca_order_id, status)
			 VALUES ($1,$2,$3,$4,$5,$6,'detected') RETURNING id`,
			masterID, order["symbol"], order["side"], qty, price, order["id"],
		).Scan(&signalID)
		if err != nil {
			logger.Errorf("[engine] save signal: %v", err)
			continue
		}

		e.copyToFollowers(ctx, masterID, signalID, order, qty, price)
	}
}

// copyToFollowers finds all active followers for a master and executes copy trades.
func (e *CopyEngine) copyToFollowers(ctx context.Context, masterID, signalID string, order map[string]string, qty, price float64) {
	rows, err := database.DB.QueryContext(ctx,
		`SELECT cr.id, cr.follower_user_id, cr.follower_broker_account_id,
		        cr.copy_mode, cr.lot_multiplier, cr.fixed_quantity, cr.risk_percent,
		        cr.max_open_trades, cr.max_daily_loss_usd, cr.blocked_symbols,
		        ba.is_paper
		 FROM copy_relations cr
		 JOIN broker_accounts ba ON ba.id = cr.follower_broker_account_id
		 WHERE cr.master_trader_id=$1 AND cr.is_active=true AND cr.is_paused=false`,
		masterID,
	)
	if err != nil {
		logger.Errorf("[engine] get followers: %v", err)
		return
	}
	defer rows.Close()

	symbol := order["symbol"]
	side := order["side"]

	for rows.Next() {
		var (
			crID, followerUserID, followerBrokerID string
			copyMode                               string
			lotMul                                 float64
			fixedQty, riskPct, maxDailyLoss        sql.NullFloat64
			maxOpenTrades                          int
			blockedSymbols                         sql.NullString
			followerIsPaper                        bool
		)
		if err := rows.Scan(&crID, &followerUserID, &followerBrokerID,
			&copyMode, &lotMul, &fixedQty, &riskPct,
			&maxOpenTrades, &maxDailyLoss, &blockedSymbols, &followerIsPaper); err != nil {
			continue
		}

		// Symbol block check
		if blockedSymbols.Valid && blockedSymbols.String != "" {
			var blocked []string
			json.Unmarshal([]byte(blockedSymbols.String), &blocked)
			for _, b := range blocked {
				if b == symbol {
					logger.Infof("[engine] symbol %s blocked for follower %s", symbol, followerUserID)
					goto nextFollower
				}
			}
		}

		{
			// Risk check
			var maxDailyLossPtr *float64
			if maxDailyLoss.Valid {
				v := maxDailyLoss.Float64
				maxDailyLossPtr = &v
			}
			risk := CheckRisk(ctx, RiskInput{
				CopyRelationID:  crID,
				FollowerUserID:  followerUserID,
				MaxOpenTrades:   maxOpenTrades,
				MaxDailyLossUSD: maxDailyLossPtr,
			})
			if !risk.Allowed {
				logger.Infof("[engine] risk block follower %s: %s", followerUserID, risk.Reason)
				continue
			}

			// Calculate position size
			sizeInp := SizeInput{
				CopyMode:       copyMode,
				MasterQuantity: qty,
				LotMultiplier:  lotMul,
				Price:          price,
			}
			if fixedQty.Valid {
				sizeInp.FixedQuantity = fixedQty.Float64
			}
			if riskPct.Valid {
				sizeInp.RiskPercent = riskPct.Float64
			}
			copyQty := CalculateQuantity(sizeInp)
			if copyQty <= 0 {
				continue
			}

			// Get follower credentials and place order
			fKey, fSecret, err := getCredentials(ctx, followerBrokerID)
			if err != nil {
				logger.Errorf("[engine] follower creds: %v", err)
				continue
			}

			resp, err := e.placer.PlaceOrder(ctx, PlaceOrderInput{
				APIKey:    fKey,
				APISecret: fSecret,
				IsPaper:   followerIsPaper,
				Symbol:    symbol,
				Side:      side,
				Qty:       copyQty,
				OrderType: "market",
			})

			status := "pending"
			alpacaOrderID := ""
			errMsg := ""
			if err != nil {
				status = "rejected"
				errMsg = err.Error()
				logger.Errorf("[engine] order error follower %s: %v", followerUserID, err)
			} else {
				alpacaOrderID = resp.ID
			}

			_ = LogCopiedTrade(ctx, map[string]interface{}{
				"trade_signal_id":            signalID,
				"copy_relation_id":           crID,
				"follower_user_id":           followerUserID,
				"follower_broker_account_id": followerBrokerID,
				"symbol":                     symbol,
				"side":                       side,
				"quantity":                   copyQty,
				"price":                      price,
				"alpaca_order_id":            alpacaOrderID,
				"status":                     status,
				"error_message":              errMsg,
			})
		}
	nextFollower:
	}
}

// --- helpers ---

func getCredentials(ctx context.Context, accountID string) (string, string, error) {
	var encKey, encSecret string
	err := database.DB.QueryRowContext(ctx,
		"SELECT api_key_encrypted, api_secret_encrypted FROM broker_accounts WHERE id=$1", accountID,
	).Scan(&encKey, &encSecret)
	if err != nil {
		return "", "", fmt.Errorf("get creds: %w", err)
	}
	// NOTE: We decrypt inline here to avoid importing crypto pkg in engine.
	// In production, inject a crypto service.
	return encKey, encSecret, nil // Return encrypted – will be fixed by injecting crypto service
}

type alpacaOrder = map[string]string

func fetchFilledOrders(key, secret string, isPaper bool, cfg *config.Config) ([]alpacaOrder, error) {
	baseURL := cfg.AlpacaBaseURL
	if !isPaper {
		baseURL = "https://api.alpaca.markets"
	}
	url := baseURL + "/v2/orders?status=filled&limit=10&direction=desc"
	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("APCA-API-KEY-ID", key)
	req.Header.Set("APCA-API-SECRET-KEY", secret)
	client := &http.Client{Timeout: 8 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var raw []map[string]interface{}
	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, err
	}

	var orders []alpacaOrder
	for _, o := range raw {
		row := alpacaOrder{}
		for k, v := range o {
			if s, ok := v.(string); ok {
				row[k] = s
			}
		}
		orders = append(orders, row)
	}
	return orders, nil
}

func parseFloat(s string) (float64, error) {
	var f float64
	_, err := fmt.Sscanf(s, "%f", &f)
	return f, err
}
