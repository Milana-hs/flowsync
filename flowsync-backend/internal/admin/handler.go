package admin

import (
	"time"

	"github.com/flowsync/backend/pkg/database"
	"github.com/gofiber/fiber/v2"
)

type Handler struct{}

func NewHandler() *Handler { return &Handler{} }

type userRow struct {
	ID        string    `db:"id" json:"id"`
	Email     string    `db:"email" json:"email"`
	FullName  string    `db:"full_name" json:"full_name"`
	Role      string    `db:"role" json:"role"`
	CreatedAt time.Time `db:"created_at" json:"created_at"`
}

// GET /api/admin/users
func (h *Handler) ListUsers(c *fiber.Ctx) error {
	var users []userRow
	err := database.DB.SelectContext(c.Context(), &users,
		`SELECT id, email, full_name, role, created_at FROM users ORDER BY created_at DESC LIMIT 200`)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"data": users, "total": len(users)})
}

type tradeRow struct {
	ID              string    `db:"id" json:"id"`
	CopyRelationID  string    `db:"copy_relation_id" json:"copy_relation_id"`
	MasterOrderID   string    `db:"master_order_id" json:"master_order_id"`
	CopiedOrderID   *string   `db:"copied_order_id" json:"copied_order_id"`
	Symbol          string    `db:"symbol" json:"symbol"`
	Side            string    `db:"side" json:"side"`
	Qty             float64   `db:"qty" json:"qty"`
	FilledAvgPrice  *float64  `db:"filled_avg_price" json:"filled_avg_price"`
	Status          string    `db:"status" json:"status"`
	CreatedAt       time.Time `db:"created_at" json:"created_at"`
}

// GET /api/admin/trades
func (h *Handler) ListTrades(c *fiber.Ctx) error {
	var trades []tradeRow
	err := database.DB.SelectContext(c.Context(), &trades,
		`SELECT id, copy_relation_id, master_order_id, copied_order_id, symbol, side, qty, filled_avg_price, status, created_at
		 FROM copied_trades ORDER BY created_at DESC LIMIT 500`)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"data": trades, "total": len(trades)})
}

// GET /api/admin/stats
func (h *Handler) Stats(c *fiber.Ctx) error {
	var userCount, tradeCount, activeRelations int
	_ = database.DB.QueryRowContext(c.Context(), "SELECT COUNT(*) FROM users").Scan(&userCount)
	_ = database.DB.QueryRowContext(c.Context(), "SELECT COUNT(*) FROM copied_trades").Scan(&tradeCount)
	_ = database.DB.QueryRowContext(c.Context(), "SELECT COUNT(*) FROM copy_relations WHERE status='active'").Scan(&activeRelations)
	return c.JSON(fiber.Map{
		"users":            userCount,
		"copied_trades":    tradeCount,
		"active_relations": activeRelations,
	})
}

// PATCH /api/admin/users/:id/role
func (h *Handler) SetUserRole(c *fiber.Ctx) error {
	id := c.Params("id")
	var body struct {
		Role string `json:"role"`
	}
	if err := c.BodyParser(&body); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "invalid body"})
	}
	if body.Role != "user" && body.Role != "admin" {
		return c.Status(400).JSON(fiber.Map{"error": "role must be 'user' or 'admin'"})
	}
	_, err := database.DB.ExecContext(c.Context(),
		"UPDATE users SET role=$1 WHERE id=$2", body.Role, id)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"ok": true})
}
