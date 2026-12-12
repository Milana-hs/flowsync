package masters

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"github.com/flowsync/backend/pkg/database"
	"github.com/google/uuid"
)

type MasterTrader struct {
	ID              uuid.UUID  `db:"id" json:"id"`
	UserID          uuid.UUID  `db:"user_id" json:"user_id"`
	Name            string     `db:"name" json:"name"`
	Description     *string    `db:"description" json:"description"`
	BrokerAccountID *uuid.UUID `db:"broker_account_id" json:"broker_account_id"`
	TotalTrades     int        `db:"total_trades" json:"total_trades"`
	WinRate         float64    `db:"win_rate" json:"win_rate"`
	TotalPnL        float64    `db:"total_pnl" json:"total_pnl"`
	MaxDrawdown     float64    `db:"max_drawdown" json:"max_drawdown"`
	IsActive        bool       `db:"is_active" json:"is_active"`
	AvatarURL       *string    `db:"avatar_url" json:"avatar_url"`
	CreatedAt       time.Time  `db:"created_at" json:"created_at"`
}

type CreateInput struct {
	Name            string  `json:"name" validate:"required"`
	Description     string  `json:"description"`
	BrokerAccountID string  `json:"broker_account_id"`
	AvatarURL       string  `json:"avatar_url"`
}

type Service struct{}

func NewService() *Service { return &Service{} }

func (s *Service) Create(ctx context.Context, userID string, inp CreateInput) (*MasterTrader, error) {
	var brokerID *string
	if inp.BrokerAccountID != "" {
		brokerID = &inp.BrokerAccountID
	}
	var desc *string
	if inp.Description != "" {
		desc = &inp.Description
	}
	var avatarURL *string
	if inp.AvatarURL != "" {
		avatarURL = &inp.AvatarURL
	}
	mt := &MasterTrader{}
	err := database.DB.QueryRowxContext(ctx,
		`INSERT INTO master_traders (user_id, name, description, broker_account_id, avatar_url)
		 VALUES ($1, $2, $3, $4, $5)
		 RETURNING id, user_id, name, description, broker_account_id, total_trades, win_rate, total_pnl, max_drawdown, is_active, avatar_url, created_at`,
		userID, inp.Name, desc, brokerID, avatarURL,
	).StructScan(mt)
	return mt, err
}

func (s *Service) List(ctx context.Context) ([]MasterTrader, error) {
	var list []MasterTrader
	err := database.DB.SelectContext(ctx, &list,
		`SELECT id, user_id, name, description, broker_account_id, total_trades, win_rate, total_pnl, max_drawdown, is_active, avatar_url, created_at
		 FROM master_traders WHERE is_active=true ORDER BY total_pnl DESC`)
	return list, err
}

func (s *Service) GetByID(ctx context.Context, id string) (*MasterTrader, error) {
	mt := &MasterTrader{}
	err := database.DB.QueryRowxContext(ctx,
		`SELECT id, user_id, name, description, broker_account_id, total_trades, win_rate, total_pnl, max_drawdown, is_active, avatar_url, created_at
		 FROM master_traders WHERE id=$1`, id,
	).StructScan(mt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return mt, err
}

func (s *Service) Update(ctx context.Context, id, userID string, inp CreateInput) (*MasterTrader, error) {
	mt := &MasterTrader{}
	err := database.DB.QueryRowxContext(ctx,
		`UPDATE master_traders SET name=$1, description=$2, avatar_url=$3
		 WHERE id=$4 AND user_id=$5
		 RETURNING id, user_id, name, description, broker_account_id, total_trades, win_rate, total_pnl, max_drawdown, is_active, avatar_url, created_at`,
		inp.Name, inp.Description, inp.AvatarURL, id, userID,
	).StructScan(mt)
	return mt, err
}

func (s *Service) Delete(ctx context.Context, id, userID string) error {
	_, err := database.DB.ExecContext(ctx,
		"UPDATE master_traders SET is_active=false WHERE id=$1 AND user_id=$2", id, userID)
	return err
}
