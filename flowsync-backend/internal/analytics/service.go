package analytics

import (
	"context"
	"time"

	"github.com/flowsync/backend/pkg/database"
)

type DailyPnL struct {
	Date       string  `db:"date" json:"date"`
	PnLUSD     float64 `db:"pnl_usd" json:"pnl_usd"`
	TradeCount int     `db:"trade_count" json:"trade_count"`
	WinCount   int     `db:"win_count" json:"win_count"`
}

type Overview struct {
	TotalPnL        float64 `json:"total_pnl"`
	WinRate         float64 `json:"win_rate"`
	TotalTrades     int     `json:"total_trades"`
	ActiveRelations int     `json:"active_relations"`
}

type Service struct{}

func NewService() *Service { return &Service{} }

func (s *Service) Overview(ctx context.Context, userID string) (*Overview, error) {
	ov := &Overview{}
	err := database.DB.QueryRowContext(ctx,
		`SELECT
			COALESCE(SUM(pnl_usd), 0),
			COUNT(*)
		 FROM copied_trades WHERE follower_user_id=$1`, userID,
	).Scan(&ov.TotalPnL, &ov.TotalTrades)
	if err != nil {
		return nil, err
	}
	if ov.TotalTrades > 0 {
		var wins int
		database.DB.QueryRowContext(ctx,
			`SELECT COUNT(*) FROM copied_trades WHERE follower_user_id=$1 AND pnl_usd > 0`, userID).Scan(&wins)
		ov.WinRate = float64(wins) / float64(ov.TotalTrades) * 100
	}
	database.DB.QueryRowContext(ctx,
		`SELECT COUNT(*) FROM copy_relations WHERE user_id=$1 AND status='active'`, userID,
	).Scan(&ov.ActiveRelations)
	return ov, nil
}

func (s *Service) PnLChart(ctx context.Context, userID string, days int) ([]DailyPnL, error) {
	since := time.Now().AddDate(0, 0, -days).Format("2006-01-02")
	var result []DailyPnL
	err := database.DB.SelectContext(ctx, &result,
		`SELECT DATE(closed_at) as date,
		        COALESCE(SUM(pnl_usd), 0) as pnl_usd,
		        COUNT(*) as trade_count,
		        SUM(CASE WHEN pnl_usd > 0 THEN 1 ELSE 0 END) as win_count
		 FROM copied_trades
		 WHERE follower_user_id=$1 AND closed_at IS NOT NULL AND DATE(closed_at) >= $2
		 GROUP BY DATE(closed_at)
		 ORDER BY date ASC`, userID, since,
	)
	return result, err
}

type Trade struct {
	ID            string     `db:"id" json:"id"`
	Symbol        string     `db:"symbol" json:"symbol"`
	Side          string     `db:"side" json:"side"`
	Quantity      float64    `db:"quantity" json:"quantity"`
	Price         *float64   `db:"price" json:"price"`
	Status        string     `db:"status" json:"status"`
	PnL           *float64   `db:"pnl_usd" json:"pnl_usd"`
	ExecutedAt    *time.Time `db:"executed_at" json:"executed_at"`
	ClosedAt      *time.Time `db:"closed_at" json:"closed_at"`
	ErrorMessage  *string    `db:"error_message" json:"error_message"`
}

func (s *Service) TradeHistory(ctx context.Context, userID, status string, limit, offset int) ([]Trade, error) {
	if limit == 0 {
		limit = 50
	}
	query := `SELECT id, symbol, side, quantity, price, status, pnl_usd, executed_at, closed_at, error_message
			  FROM copied_trades WHERE follower_user_id=$1`
	args := []interface{}{userID}
	if status != "" {
		query += " AND status=$2 ORDER BY created_at DESC LIMIT $3 OFFSET $4"
		args = append(args, status, limit, offset)
	} else {
		query += " ORDER BY created_at DESC LIMIT $2 OFFSET $3"
		args = append(args, limit, offset)
	}
	var trades []Trade
	err := database.DB.SelectContext(ctx, &trades, query, args...)
	return trades, err
}
