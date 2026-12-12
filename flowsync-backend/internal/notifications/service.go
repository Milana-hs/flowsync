package notifications

import (
	"context"
	"time"

	"github.com/flowsync/backend/pkg/database"
)

type Notification struct {
	ID           string     `db:"id" json:"id"`
	UserID       string     `db:"user_id" json:"user_id"`
	Type         string     `db:"type" json:"type"`
	Title        string     `db:"title" json:"title"`
	Message      string     `db:"message" json:"message"`
	IsRead       bool       `db:"is_read" json:"is_read"`
	MetadataJSON *string    `db:"metadata_json" json:"metadata"`
	CreatedAt    time.Time  `db:"created_at" json:"created_at"`
}

type Service struct{}

func NewService() *Service { return &Service{} }

func (s *Service) GetAll(ctx context.Context, userID string) ([]Notification, error) {
	var list []Notification
	err := database.DB.SelectContext(ctx, &list,
		`SELECT id, user_id, type, title, message, is_read, metadata_json, created_at
		 FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100`, userID)
	return list, err
}

func (s *Service) MarkRead(ctx context.Context, id, userID string) error {
	_, err := database.DB.ExecContext(ctx,
		"UPDATE notifications SET is_read=true WHERE id=$1 AND user_id=$2", id, userID)
	return err
}

func (s *Service) Create(ctx context.Context, userID, notifType, title, message string) error {
	_, err := database.DB.ExecContext(ctx,
		`INSERT INTO notifications (user_id, type, title, message) VALUES ($1,$2,$3,$4)`,
		userID, notifType, title, message)
	return err
}

func (s *Service) MarkAllRead(ctx context.Context, userID string) error {
	_, err := database.DB.ExecContext(ctx,
		"UPDATE notifications SET is_read=true WHERE user_id=$1", userID)
	return err
}

func (s *Service) Delete(ctx context.Context, id, userID string) error {
	_, err := database.DB.ExecContext(ctx,
		"DELETE FROM notifications WHERE id=$1 AND user_id=$2", id, userID)
	return err
}
