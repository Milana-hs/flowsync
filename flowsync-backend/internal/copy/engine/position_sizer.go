package engine

import (
	"math"
)

// PositionSizer calculates the quantity to copy for a follower based on the copy mode.
type SizeInput struct {
	CopyMode        string
	MasterQuantity  float64
	MasterBalance   float64
	FollowerBalance float64
	LotMultiplier   float64
	FixedQuantity   float64
	RiskPercent     float64
	Price           float64
}

func CalculateQuantity(inp SizeInput) float64 {
	switch inp.CopyMode {
	case "fixed_lot":
		// Always use fixed_quantity
		if inp.FixedQuantity > 0 {
			return inp.FixedQuantity
		}
		return inp.MasterQuantity

	case "proportional":
		// Scale master quantity by follower/master balance ratio
		if inp.MasterBalance <= 0 {
			return inp.MasterQuantity
		}
		ratio := inp.FollowerBalance / inp.MasterBalance
		qty := inp.MasterQuantity * ratio * inp.LotMultiplier
		return roundQty(qty)

	case "fixed_risk":
		// Risk a fixed % of follower balance per trade
		if inp.Price <= 0 || inp.RiskPercent <= 0 {
			return inp.MasterQuantity
		}
		riskAmount := inp.FollowerBalance * (inp.RiskPercent / 100.0)
		qty := riskAmount / inp.Price
		return roundQty(qty)

	case "mirror":
		// Exact same quantity as master
		return inp.MasterQuantity

	default:
		return inp.MasterQuantity
	}
}

func roundQty(qty float64) float64 {
	// Round to 4 decimal places, minimum 1 (fractional shares)
	rounded := math.Round(qty*10000) / 10000
	if rounded < 0.0001 {
		return 0.0001
	}
	return rounded
}
