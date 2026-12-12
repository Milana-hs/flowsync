package auth

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net"
	"time"

	"github.com/flowsync/backend/pkg/config"
	"github.com/flowsync/backend/pkg/database"
	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"
)

type Service struct {
	cfg *config.Config
}

func NewService(cfg *config.Config) *Service {
	return &Service{cfg: cfg}
}

type User struct {
	ID           uuid.UUID `db:"id" json:"id"`
	Email        string    `db:"email" json:"email"`
	PasswordHash string    `db:"password_hash" json:"-"`
	FullName     string    `db:"full_name" json:"full_name"`
	Role         string    `db:"role" json:"role"`
	CreatedAt    time.Time `db:"created_at" json:"created_at"`
	UpdatedAt    time.Time `db:"updated_at" json:"updated_at"`
}

type RegisterInput struct {
	Email    string `json:"email" validate:"required,email"`
	Password string `json:"password" validate:"required,min=8"`
	FullName string `json:"full_name" validate:"required"`
}

type LoginInput struct {
	Email    string `json:"email" validate:"required,email"`
	Password string `json:"password" validate:"required"`
}

func (s *Service) Register(ctx context.Context, inp RegisterInput) (*User, error) {
	var exists bool
	err := database.DB.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM users WHERE email=$1)", inp.Email).Scan(&exists)
	if err != nil {
		return nil, err
	}
	if exists {
		return nil, errors.New("email already registered")
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(inp.Password), bcrypt.DefaultCost)
	if err != nil {
		return nil, err
	}

	user := &User{}
	err = database.DB.QueryRowxContext(ctx,
		`INSERT INTO users (email, password_hash, full_name) VALUES ($1, $2, $3)
		 RETURNING id, email, password_hash, full_name, role, created_at, updated_at`,
		inp.Email, string(hash), inp.FullName,
	).StructScan(user)
	if err != nil {
		return nil, fmt.Errorf("insert user: %w", err)
	}

	// Create default preferences
	_, _ = database.DB.ExecContext(ctx,
		`INSERT INTO user_preferences (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, user.ID)
	// Create default notification settings
	_, _ = database.DB.ExecContext(ctx,
		`INSERT INTO notification_settings (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, user.ID)
	return user, nil
}

func (s *Service) Login(ctx context.Context, inp LoginInput, ip string) (*User, string, string, error) {
	user := &User{}
	err := database.DB.QueryRowxContext(ctx,
		`SELECT id, email, password_hash, full_name, role, created_at, updated_at FROM users WHERE email=$1`, inp.Email,
	).StructScan(user)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, "", "", errors.New("invalid credentials")
		}
		return nil, "", "", err
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(inp.Password)); err != nil {
		return nil, "", "", errors.New("invalid credentials")
	}

	accessToken, err := GenerateAccessToken(user.ID.String(), user.Role, s.cfg.JWT.Secret, s.cfg.JWT.AccessExpiry)
	if err != nil {
		return nil, "", "", err
	}
	refreshToken, err := GenerateRefreshToken()
	if err != nil {
		return nil, "", "", err
	}

	netIP := net.ParseIP(ip)
	ipStr := ""
	if netIP != nil {
		ipStr = netIP.String()
	}

	_, err = database.DB.ExecContext(ctx,
		`INSERT INTO sessions (user_id, refresh_token, expires_at, ip_address) VALUES ($1, $2, $3, $4)`,
		user.ID, refreshToken, time.Now().Add(s.cfg.JWT.RefreshExpiry), ipStr,
	)
	if err != nil {
		return nil, "", "", fmt.Errorf("create session: %w", err)
	}

	return user, accessToken, refreshToken, nil
}

func (s *Service) RefreshToken(ctx context.Context, refreshToken string) (string, string, error) {
	var userID, role string
	var expiresAt time.Time
	err := database.DB.QueryRowContext(ctx,
		`SELECT u.id, u.role, se.expires_at FROM sessions se JOIN users u ON se.user_id=u.id WHERE se.refresh_token=$1`,
		refreshToken,
	).Scan(&userID, &role, &expiresAt)
	if err != nil {
		return "", "", errors.New("invalid refresh token")
	}
	if time.Now().After(expiresAt) {
		_, _ = database.DB.ExecContext(ctx, "DELETE FROM sessions WHERE refresh_token=$1", refreshToken)
		return "", "", errors.New("refresh token expired")
	}

	newAccess, err := GenerateAccessToken(userID, role, s.cfg.JWT.Secret, s.cfg.JWT.AccessExpiry)
	if err != nil {
		return "", "", err
	}
	newRefresh, err := GenerateRefreshToken()
	if err != nil {
		return "", "", err
	}

	_, err = database.DB.ExecContext(ctx,
		`UPDATE sessions SET refresh_token=$1, expires_at=$2 WHERE refresh_token=$3`,
		newRefresh, time.Now().Add(s.cfg.JWT.RefreshExpiry), refreshToken,
	)
	if err != nil {
		return "", "", err
	}

	return newAccess, newRefresh, nil
}

func (s *Service) Logout(ctx context.Context, refreshToken string) error {
	_, err := database.DB.ExecContext(ctx, "DELETE FROM sessions WHERE refresh_token=$1", refreshToken)
	return err
}

func (s *Service) GetUser(ctx context.Context, userID string) (*User, error) {
	user := &User{}
	err := database.DB.QueryRowxContext(ctx,
		`SELECT id, email, password_hash, full_name, role, created_at, updated_at FROM users WHERE id=$1`, userID,
	).StructScan(user)
	if err != nil {
		return nil, err
	}
	return user, nil
}

func (s *Service) UpdateProfile(ctx context.Context, userID, fullName string) (*User, error) {
	user := &User{}
	err := database.DB.QueryRowxContext(ctx,
		`UPDATE users SET full_name=$1, updated_at=NOW() WHERE id=$2
		 RETURNING id, email, password_hash, full_name, role, created_at, updated_at`,
		fullName, userID,
	).StructScan(user)
	return user, err
}

func (s *Service) ChangePassword(ctx context.Context, userID, oldPassword, newPassword string) error {
	var hash string
	err := database.DB.QueryRowContext(ctx, "SELECT password_hash FROM users WHERE id=$1", userID).Scan(&hash)
	if err != nil {
		return err
	}
	if err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(oldPassword)); err != nil {
		return errors.New("current password incorrect")
	}
	newHash, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	_, err = database.DB.ExecContext(ctx, "UPDATE users SET password_hash=$1, updated_at=NOW() WHERE id=$2", string(newHash), userID)
	return err
}
