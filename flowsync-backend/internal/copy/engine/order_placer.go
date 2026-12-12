package engine

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/flowsync/backend/pkg/config"
	"github.com/flowsync/backend/pkg/database"
	"github.com/flowsync/backend/pkg/logger"
)

type OrderPlacer struct {
	cfg *config.Config
}

func NewOrderPlacer(cfg *config.Config) *OrderPlacer {
	return &OrderPlacer{cfg: cfg}
}

type PlaceOrderInput struct {
	APIKey    string
	APISecret string
	IsPaper   bool
	Symbol    string
	Side      string // "buy" | "sell"
	Qty       float64
	OrderType string // "market" | "limit"
	LimitPrice *float64
}

type AlpacaOrderResponse struct {
	ID     string `json:"id"`
	Status string `json:"status"`
}

func (p *OrderPlacer) PlaceOrder(ctx context.Context, inp PlaceOrderInput) (*AlpacaOrderResponse, error) {
	baseURL := p.cfg.AlpacaBaseURL
	if !inp.IsPaper {
		baseURL = "https://api.alpaca.markets"
	}

	body := map[string]interface{}{
		"symbol":        inp.Symbol,
		"qty":           fmt.Sprintf("%.4f", inp.Qty),
		"side":          inp.Side,
		"type":          inp.OrderType,
		"time_in_force": "gtc",
	}
	if inp.OrderType == "limit" && inp.LimitPrice != nil {
		body["limit_price"] = fmt.Sprintf("%.4f", *inp.LimitPrice)
	}

	jsonBody, _ := json.Marshal(body)
	req, err := http.NewRequestWithContext(ctx, "POST", baseURL+"/v2/orders", bytes.NewBuffer(jsonBody))
	if err != nil {
		return nil, err
	}
	req.Header.Set("APCA-API-KEY-ID", inp.APIKey)
	req.Header.Set("APCA-API-SECRET-KEY", inp.APISecret)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("alpaca order request: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 400 {
		var errResp map[string]interface{}
		json.NewDecoder(resp.Body).Decode(&errResp)
		return nil, fmt.Errorf("alpaca error %d: %v", resp.StatusCode, errResp)
	}

	var order AlpacaOrderResponse
	if err := json.NewDecoder(resp.Body).Decode(&order); err != nil {
		return nil, err
	}
	logger.Infof("[engine] order placed: %s %s %s qty=%.4f", inp.Side, inp.Symbol, order.ID, inp.Qty)
	return &order, nil
}

// LogCopiedTrade inserts a copied_trade record.
func LogCopiedTrade(ctx context.Context, params map[string]interface{}) error {
	_, err := database.DB.ExecContext(ctx,
		`INSERT INTO copied_trades (
			trade_signal_id, copy_relation_id, follower_user_id, follower_broker_account_id,
			symbol, side, quantity, price, alpaca_order_id, status, executed_at
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
		params["trade_signal_id"], params["copy_relation_id"], params["follower_user_id"],
		params["follower_broker_account_id"], params["symbol"], params["side"],
		params["quantity"], params["price"], params["alpaca_order_id"], params["status"],
		time.Now(),
	)
	return err
}
