package notifications

import (
	"github.com/gofiber/fiber/v2"
)

type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

// GET /api/notifications
func (h *Handler) List(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	notes, err := h.svc.GetAll(c.Context(), userID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"data": notes})
}

// PATCH /api/notifications/:id/read
func (h *Handler) MarkRead(c *fiber.Ctx) error {
	id := c.Params("id")
	userID := c.Locals("userID").(string)
	if err := h.svc.MarkRead(c.Context(), id, userID); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"ok": true})
}

// PATCH /api/notifications/read-all
func (h *Handler) MarkAllRead(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	if err := h.svc.MarkAllRead(c.Context(), userID); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"ok": true})
}

// DELETE /api/notifications/:id
func (h *Handler) Delete(c *fiber.Ctx) error {
	id := c.Params("id")
	userID := c.Locals("userID").(string)
	if err := h.svc.Delete(c.Context(), id, userID); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"ok": true})
}
