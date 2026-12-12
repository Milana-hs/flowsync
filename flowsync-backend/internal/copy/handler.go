package copy

import (
	"github.com/go-playground/validator/v10"
	"github.com/gofiber/fiber/v2"
)

type Handler struct {
	svc      *Service
	validate *validator.Validate
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc, validate: validator.New()}
}

func (h *Handler) Create(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	var inp CreateRelationInput
	if err := c.BodyParser(&inp); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "invalid body"})
	}
	if err := h.validate.Struct(inp); err != nil {
		return c.Status(422).JSON(fiber.Map{"error": err.Error()})
	}
	cr, err := h.svc.Create(c.Context(), userID, inp)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.Status(201).JSON(cr)
}

func (h *Handler) List(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	list, err := h.svc.List(c.Context(), userID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"data": list})
}

func (h *Handler) Pause(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	if err := h.svc.Pause(c.Context(), c.Params("id"), userID); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"message": "paused"})
}

func (h *Handler) Resume(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	if err := h.svc.Resume(c.Context(), c.Params("id"), userID); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"message": "resumed"})
}

func (h *Handler) Delete(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	if err := h.svc.Delete(c.Context(), c.Params("id"), userID); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"message": "stopped"})
}
