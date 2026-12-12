package analytics

import (
	"strconv"

	"github.com/gofiber/fiber/v2"
)

type Handler struct{ svc *Service }

func NewHandler(svc *Service) *Handler { return &Handler{svc: svc} }

func (h *Handler) Overview(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	ov, err := h.svc.Overview(c.Context(), userID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(ov)
}

func (h *Handler) PnLChart(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	days, _ := strconv.Atoi(c.Query("days", "30"))
	data, err := h.svc.PnLChart(c.Context(), userID, days)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"data": data})
}

func (h *Handler) TradeHistory(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	status := c.Query("status")
	limit, _ := strconv.Atoi(c.Query("limit", "50"))
	offset, _ := strconv.Atoi(c.Query("offset", "0"))
	trades, err := h.svc.TradeHistory(c.Context(), userID, status, limit, offset)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"data": trades})
}
