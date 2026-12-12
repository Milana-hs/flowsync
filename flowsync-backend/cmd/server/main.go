package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"os/signal"
	"syscall"

	"github.com/flowsync/backend/internal/admin"
	"github.com/flowsync/backend/internal/analytics"
	"github.com/flowsync/backend/internal/auth"
	"github.com/flowsync/backend/internal/broker"
	copymod "github.com/flowsync/backend/internal/copy"
	"github.com/flowsync/backend/internal/copy/engine"
	"github.com/flowsync/backend/internal/masters"
	"github.com/flowsync/backend/internal/middleware"
	"github.com/flowsync/backend/internal/notifications"
	wsmod "github.com/flowsync/backend/internal/websocket"
	"github.com/flowsync/backend/pkg/config"
	"github.com/flowsync/backend/pkg/database"
	"github.com/flowsync/backend/pkg/logger"

	fiberws "github.com/gofiber/contrib/websocket"
	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/recover"
	"github.com/jmoiron/sqlx"
)

func main() {
	cfg := config.Load()
	logger.Init(cfg.Env)
	defer logger.Sync()

	// Connect DB
	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatalf("DB connect failed: %v", err)
	}
	defer db.Close()

	// Run migrations from file
	runMigrations(db)

	// Init services
	authSvc := auth.NewService(cfg)
	brokerSvc := broker.NewService(cfg)
	mastersSvc := masters.NewService()
	copySvc := copymod.NewService()
	analyticsSvc := analytics.NewService()
	notifSvc := notifications.NewService()

	// Init handlers
	authH := auth.NewHandler(authSvc)
	brokerH := broker.NewHandler(brokerSvc)
	mastersH := masters.NewHandler(mastersSvc)
	copyH := copymod.NewHandler(copySvc)
	analyticsH := analytics.NewHandler(analyticsSvc)
	notifH := notifications.NewHandler(notifSvc)
	adminH := admin.NewHandler()

	// Start copy engine
	copyEngine := engine.NewCopyEngine(cfg)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	copyEngine.Start(ctx)

	// ===== Fiber app =====
	app := fiber.New(fiber.Config{
		ErrorHandler: func(c *fiber.Ctx, err error) error {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		},
	})
	app.Use(recover.New())
	app.Use(cors.New(cors.Config{
		AllowOrigins:     cfg.FrontendURL,
		AllowHeaders:     "Origin, Content-Type, Accept, Authorization",
		AllowMethods:     "GET, POST, PUT, PATCH, DELETE, OPTIONS",
		AllowCredentials: true,
	}))

	// ===== Routes =====
	api := app.Group("/api")

	// Auth
	api.Post("/auth/register", authH.Register)
	api.Post("/auth/login", authH.Login)
	api.Post("/auth/refresh", authH.RefreshToken)
	api.Post("/auth/logout", authH.Logout)

	// Protected
	protected := api.Group("/", middleware.AuthRequired(cfg))

	// Users
	protected.Get("/users/me", authH.Me)
	protected.Patch("/users/me", authH.UpdateProfile)
	protected.Patch("/users/me/password", authH.ChangePassword)

	// User Preferences
	protected.Get("/users/me/preferences", func(c *fiber.Ctx) error {
		userID := c.Locals("userID").(string)
		var prefs struct {
			Theme       string `db:"theme" json:"theme"`
			AccentColor string `db:"accent_color" json:"accent_color"`
			Timezone    string `db:"timezone" json:"timezone"`
			Currency    string `db:"currency" json:"currency"`
			EmailNotifs bool   `db:"email_notifications" json:"email_notifications"`
		}
		err := database.DB.QueryRowxContext(c.Context(),
			`SELECT theme, accent_color, timezone, currency, email_notifications
			 FROM user_preferences WHERE user_id=$1`, userID).StructScan(&prefs)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(prefs)
	})

	protected.Patch("/users/me/preferences", func(c *fiber.Ctx) error {
		userID := c.Locals("userID").(string)
		var body struct {
			Theme       *string `json:"theme"`
			AccentColor *string `json:"accent_color"`
			Timezone    *string `json:"timezone"`
			Currency    *string `json:"currency"`
			EmailNotifs *bool   `json:"email_notifications"`
		}
		if err := c.BodyParser(&body); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": "invalid body"})
		}
		_, err := database.DB.ExecContext(c.Context(),
			`INSERT INTO user_preferences (user_id, theme, accent_color, timezone, currency, email_notifications)
			 VALUES ($1, COALESCE($2,'dark'), COALESCE($3,'blue'), COALESCE($4,'UTC'), COALESCE($5,'USD'), COALESCE($6,true))
			 ON CONFLICT (user_id) DO UPDATE SET
			   theme = COALESCE(EXCLUDED.theme, user_preferences.theme),
			   accent_color = COALESCE(EXCLUDED.accent_color, user_preferences.accent_color),
			   timezone = COALESCE(EXCLUDED.timezone, user_preferences.timezone),
			   currency = COALESCE(EXCLUDED.currency, user_preferences.currency),
			   email_notifications = COALESCE(EXCLUDED.email_notifications, user_preferences.email_notifications),
			   updated_at = NOW()`,
			userID, body.Theme, body.AccentColor, body.Timezone, body.Currency, body.EmailNotifs)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(fiber.Map{"ok": true})
	})

	// Broker
	protected.Post("/broker/connect", brokerH.Connect)
	protected.Get("/broker/account", brokerH.GetAccount)
	protected.Get("/broker/status", brokerH.Status)
	protected.Delete("/broker/disconnect", brokerH.Disconnect)

	// Masters
	protected.Get("/masters", mastersH.List)
	protected.Post("/masters", mastersH.Create)
	protected.Get("/masters/:id", mastersH.GetByID)
	protected.Put("/masters/:id", mastersH.Update)
	protected.Delete("/masters/:id", mastersH.Delete)

	// Copy relations
	protected.Get("/copy-relations", copyH.List)
	protected.Post("/copy-relations", copyH.Create)
	protected.Post("/copy-relations/:id/pause", copyH.Pause)
	protected.Post("/copy-relations/:id/resume", copyH.Resume)
	protected.Delete("/copy-relations/:id", copyH.Delete)

	// Analytics
	protected.Get("/analytics/overview", analyticsH.Overview)
	protected.Get("/analytics/pnl-chart", analyticsH.PnLChart)
	protected.Get("/analytics/trades", analyticsH.TradeHistory)

	// Notifications
	protected.Get("/notifications", notifH.List)
	protected.Patch("/notifications/read-all", notifH.MarkAllRead)
	protected.Patch("/notifications/:id/read", notifH.MarkRead)
	protected.Delete("/notifications/:id", notifH.Delete)

	// Admin
	adminGroup := api.Group("/admin", middleware.AuthRequired(cfg), middleware.AdminRequired())
	adminGroup.Get("/users", adminH.ListUsers)
	adminGroup.Patch("/users/:id/role", adminH.SetUserRole)
	adminGroup.Get("/trades", adminH.ListTrades)
	adminGroup.Get("/stats", adminH.Stats)

	// WebSocket
	app.Use("/api/ws", func(c *fiber.Ctx) error {
		if fiberws.IsWebSocketUpgrade(c) {
			return c.Next()
		}
		return fiber.ErrUpgradeRequired
	})
	app.Get("/api/ws", middleware.AuthRequired(cfg), fiberws.New(func(c *fiberws.Conn) {
		userID, _ := c.Locals("userID").(string)
		client := wsmod.NewClient(userID, c)
		wsmod.HandleClient(client)
	}))

	// Health
	app.Get("/health", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{"status": "ok", "engine": "running"})
	})

	// Graceful shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt, syscall.SIGTERM)
	go func() {
		<-quit
		logger.Info("Shutting down...")
		copyEngine.Stop()
		app.Shutdown()
	}()

	addr := fmt.Sprintf(":%s", cfg.Port)
	logger.Infof("FlowSync backend running on http://localhost%s", addr)
	if err := app.Listen(addr); err != nil {
		logger.Fatalf("Server error: %v", err)
	}
}

func runMigrations(db *sqlx.DB) {
	data, err := os.ReadFile("migrations/0001_init_schema.up.sql")
	if err != nil {
		logger.Warnf("Could not read migration file: %v", err)
		return
	}
	if _, err := db.Exec(string(data)); err != nil {
		logger.Warnf("Migration warning (tables may already exist): %v", err)
	} else {
		logger.Info("Migrations applied")
	}
}
