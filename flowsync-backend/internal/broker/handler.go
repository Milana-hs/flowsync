package broker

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

func (h *Handler) Connect(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	var inp ConnectInput
	if err := c.BodyParser(&inp); err != nil {
		return c.Status(400).JSON(fiber.Map{"error": "invalid body"})
	}
	if err := h.validate.Struct(inp); err != nil {
		return c.Status(422).JSON(fiber.Map{"error": err.Error()})
	}
	acc, err := h.svc.Connect(c.Context(), userID, inp)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.Status(201).JSON(acc)
}

func (h *Handler) GetAccount(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	acc, err := h.svc.GetAccount(c.Context(), userID)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	if acc == nil {
		return c.Status(404).JSON(fiber.Map{"error": "no active broker account"})
	}
	return c.JSON(acc)
}

func (h *Handler) Status(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	acc, _ := h.svc.GetAccount(c.Context(), userID)
	if acc == nil {
		return c.JSON(fiber.Map{"connected": false})
	}
	return c.JSON(fiber.Map{"connected": true, "is_paper": acc.IsPaper, "account_id": acc.AccountID})
}

func (h *Handler) Disconnect(c *fiber.Ctx) error {
	userID := c.Locals("userID").(string)
	if err := h.svc.Disconnect(c.Context(), userID); err != nil {
		return c.Status(500).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"message": "disconnected"})
}
