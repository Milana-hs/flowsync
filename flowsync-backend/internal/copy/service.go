package copy

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"github.com/flowsync/backend/pkg/database"
	"github.com/google/uuid"
)

type CopyRelation struct {
	ID                      uuid.UUID  `db:"id" json:"id"`
	FollowerUserID          uuid.UUID  `db:"follower_user_id" json:"follower_user_id"`
	MasterTraderID          uuid.UUID  `db:"master_trader_id" json:"master_trader_id"`
	FollowerBrokerAccountID uuid.UUID  `db:"follower_broker_account_id" json:"follower_broker_account_id"`
	CopyMode                string     `db:"copy_mode" json:"copy_mode"`
	LotMultiplier           float64    `db:"lot_multiplier" json:"lot_multiplier"`
	FixedQuantity           *float64   `db:"fixed_quantity" json:"fixed_quantity"`
	RiskPercent             *float64   `db:"risk_percent" json:"risk_percent"`
	MaxOpenTrades           int        `db:"max_open_trades" json:"max_open_trades"`
	MaxDailyLossUSD         *float64   `db:"max_daily_loss_usd" json:"max_daily_loss_usd"`
	AllowedSymbols          *string    `db:"allowed_symbols" json:"allowed_symbols"`
	BlockedSymbols          *string    `db:"blocked_symbols" json:"blocked_symbols"`
	CopyTP                  bool       `db:"copy_tp" json:"copy_tp"`
	CopySL                  bool       `db:"copy_sl" json:"copy_sl"`
	IsActive                bool       `db:"is_active" json:"is_active"`
	IsPaused                bool       `db:"is_paused" json:"is_paused"`
	CreatedAt               time.Time  `db:"created_at" json:"created_at"`
	UpdatedAt               time.Time  `db:"updated_at" json:"updated_at"`
}

type CreateRelationInput struct {
	MasterTraderID          string   `json:"master_trader_id" validate:"required"`
	FollowerBrokerAccountID string   `json:"follower_broker_account_id" validate:"required"`
	CopyMode                string   `json:"copy_mode" validate:"required,oneof=fixed_lot proportional fixed_risk mirror"`
	LotMultiplier           float64  `json:"lot_multiplier"`
	FixedQuantity           *float64 `json:"fixed_quantity"`
	RiskPercent             *float64 `json:"risk_percent"`
	MaxOpenTrades           int      `json:"max_open_trades"`
	MaxDailyLossUSD         *float64 `json:"max_daily_loss_usd"`
	AllowedSymbols          *string  `json:"allowed_symbols"`
	BlockedSymbols          *string  `json:"blocked_symbols"`
	CopyTP                  bool     `json:"copy_tp"`
	CopySL                  bool     `json:"copy_sl"`
}

type Service struct{}

func NewService() *Service { return &Service{} }

func (s *Service) Create(ctx context.Context, userID string, inp CreateRelationInput) (*CopyRelation, error) {
	if inp.MaxOpenTrades == 0 {
		inp.MaxOpenTrades = 10
	}
	if inp.LotMultiplier == 0 {
		inp.LotMultiplier = 1.0
	}
	cr := &CopyRelation{}
	err := database.DB.QueryRowxContext(ctx,
		`INSERT INTO copy_relations (
			follower_user_id, master_trader_id, follower_broker_account_id,
			copy_mode, lot_multiplier, fixed_quantity, risk_percent,
			max_open_trades, max_daily_loss_usd, allowed_symbols, blocked_symbols,
			copy_tp, copy_sl
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
		RETURNING *`,
		userID, inp.MasterTraderID, inp.FollowerBrokerAccountID,
		inp.CopyMode, inp.LotMultiplier, inp.FixedQuantity, inp.RiskPercent,
		inp.MaxOpenTrades, inp.MaxDailyLossUSD, inp.AllowedSymbols, inp.BlockedSymbols,
		inp.CopyTP, inp.CopySL,
	).StructScan(cr)
	return cr, err
}

func (s *Service) List(ctx context.Context, userID string) ([]CopyRelation, error) {
	var list []CopyRelation
	err := database.DB.SelectContext(ctx, &list,
		`SELECT * FROM copy_relations WHERE follower_user_id=$1 AND is_active=true ORDER BY created_at DESC`, userID)
	return list, err
}

func (s *Service) GetByID(ctx context.Context, id, userID string) (*CopyRelation, error) {
	cr := &CopyRelation{}
	err := database.DB.QueryRowxContext(ctx,
		`SELECT * FROM copy_relations WHERE id=$1 AND follower_user_id=$2`, id, userID,
	).StructScan(cr)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return cr, err
}

func (s *Service) Pause(ctx context.Context, id, userID string) error {
	_, err := database.DB.ExecContext(ctx,
		"UPDATE copy_relations SET is_paused=true, updated_at=NOW() WHERE id=$1 AND follower_user_id=$2", id, userID)
	return err
}

func (s *Service) Resume(ctx context.Context, id, userID string) error {
	_, err := database.DB.ExecContext(ctx,
		"UPDATE copy_relations SET is_paused=false, updated_at=NOW() WHERE id=$1 AND follower_user_id=$2", id, userID)
	return err
}

func (s *Service) Delete(ctx context.Context, id, userID string) error {
	_, err := database.DB.ExecContext(ctx,
		"UPDATE copy_relations SET is_active=false, updated_at=NOW() WHERE id=$1 AND follower_user_id=$2", id, userID)
	return err
}
