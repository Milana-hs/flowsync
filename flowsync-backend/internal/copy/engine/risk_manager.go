package engine

import (
	"context"
	"time"

	"github.com/flowsync/backend/pkg/database"
	"github.com/flowsync/backend/pkg/logger"
)

// RiskCheck validates if a trade should be placed for a follower.
type RiskInput struct {
	CopyRelationID  string
	FollowerUserID  string
	MaxOpenTrades   int
	MaxDailyLossUSD *float64
}

type RiskResult struct {
	Allowed bool
	Reason  string
}

func CheckRisk(ctx context.Context, inp RiskInput) RiskResult {
	// 1. Check open trades count
	var openCount int
	err := database.DB.QueryRowContext(ctx,
		`SELECT COUNT(*) FROM copied_trades WHERE copy_relation_id=$1 AND status='pending'`,
		inp.CopyRelationID,
	).Scan(&openCount)
	if err != nil {
		logger.Errorf("risk check open trades: %v", err)
		return RiskResult{Allowed: false, Reason: "db error checking open trades"}
	}
	if openCount >= inp.MaxOpenTrades {
		return RiskResult{Allowed: false, Reason: "max open trades reached"}
	}

	// 2. Check daily loss limit
	if inp.MaxDailyLossUSD != nil && *inp.MaxDailyLossUSD > 0 {
		var dailyLoss float64
		today := time.Now().UTC().Format("2006-01-02")
		err = database.DB.QueryRowContext(ctx,
			`SELECT COALESCE(SUM(pnl_usd), 0) FROM copied_trades
			 WHERE follower_user_id=$1 AND pnl_usd < 0 AND DATE(closed_at)=$2`,
			inp.FollowerUserID, today,
		).Scan(&dailyLoss)
		if err != nil {
			logger.Errorf("risk check daily loss: %v", err)
			return RiskResult{Allowed: false, Reason: "db error checking daily loss"}
		}
		if -dailyLoss >= *inp.MaxDailyLossUSD {
			return RiskResult{Allowed: false, Reason: "max daily loss limit reached"}
		}
	}

	return RiskResult{Allowed: true}
}
