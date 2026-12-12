package broker

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"github.com/flowsync/backend/pkg/config"
	"github.com/flowsync/backend/pkg/crypto"
	"github.com/flowsync/backend/pkg/database"
	"github.com/google/uuid"
)

type BrokerAccount struct {
	ID                    uuid.UUID  `db:"id" json:"id"`
	UserID                uuid.UUID  `db:"user_id" json:"user_id"`
	BrokerName            string     `db:"broker_name" json:"broker_name"`
	IsPaper               bool       `db:"is_paper" json:"is_paper"`
	IsActive              bool       `db:"is_active" json:"is_active"`
	AccountID             *string    `db:"account_id" json:"account_id"`
	LastSyncedAt          *time.Time `db:"last_synced_at" json:"last_synced_at"`
	CreatedAt             time.Time  `db:"created_at" json:"created_at"`
}

type ConnectInput struct {
	APIKey    string `json:"api_key" validate:"required"`
	APISecret string `json:"api_secret" validate:"required"`
	IsPaper   bool   `json:"is_paper"`
}

type Service struct {
	cfg *config.Config
}

func NewService(cfg *config.Config) *Service {
	return &Service{cfg: cfg}
}

func (s *Service) Connect(ctx context.Context, userID string, inp ConnectInput) (*BrokerAccount, error) {
	encKey, err := crypto.Encrypt(s.cfg.AESKey, inp.APIKey)
	if err != nil {
		return nil, errors.New("failed to encrypt api key")
	}
	encSecret, err := crypto.Encrypt(s.cfg.AESKey, inp.APISecret)
	if err != nil {
		return nil, errors.New("failed to encrypt api secret")
	}

	// Deactivate existing accounts for this user
	_, _ = database.DB.ExecContext(ctx, "UPDATE broker_accounts SET is_active=false WHERE user_id=$1", userID)

	acc := &BrokerAccount{}
	err = database.DB.QueryRowxContext(ctx,
		`INSERT INTO broker_accounts (user_id, api_key_encrypted, api_secret_encrypted, is_paper)
		 VALUES ($1, $2, $3, $4)
		 RETURNING id, user_id, broker_name, is_paper, is_active, account_id, last_synced_at, created_at`,
		userID, encKey, encSecret, inp.IsPaper,
	).StructScan(acc)
	return acc, err
}

func (s *Service) GetAccount(ctx context.Context, userID string) (*BrokerAccount, error) {
	acc := &BrokerAccount{}
	err := database.DB.QueryRowxContext(ctx,
		`SELECT id, user_id, broker_name, is_paper, is_active, account_id, last_synced_at, created_at
		 FROM broker_accounts WHERE user_id=$1 AND is_active=true ORDER BY created_at DESC LIMIT 1`,
		userID,
	).StructScan(acc)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return acc, err
}

func (s *Service) Disconnect(ctx context.Context, userID string) error {
	_, err := database.DB.ExecContext(ctx,
		"UPDATE broker_accounts SET is_active=false WHERE user_id=$1", userID)
	return err
}

// GetDecryptedCredentials returns the decrypted API key+secret for a broker account.
func (s *Service) GetDecryptedCredentials(ctx context.Context, accountID string) (string, string, error) {
	var encKey, encSecret string
	err := database.DB.QueryRowContext(ctx,
		"SELECT api_key_encrypted, api_secret_encrypted FROM broker_accounts WHERE id=$1", accountID,
	).Scan(&encKey, &encSecret)
	if err != nil {
		return "", "", err
	}
	key, err := crypto.Decrypt(s.cfg.AESKey, encKey)
	if err != nil {
		return "", "", err
	}
	secret, err := crypto.Decrypt(s.cfg.AESKey, encSecret)
	if err != nil {
		return "", "", err
	}
	return key, secret, nil
}
