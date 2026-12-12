package websocket

import (
	"encoding/json"
	"sync"

	"github.com/flowsync/backend/pkg/logger"
	"github.com/gofiber/contrib/websocket"
)

type Event struct {
	Type    string      `json:"type"`
	Payload interface{} `json:"payload"`
}

type Client struct {
	UserID string
	Conn   *websocket.Conn
	send   chan []byte
}

type Hub struct {
	mu      sync.RWMutex
	clients map[string][]*Client
}

var GlobalHub = &Hub{
	clients: make(map[string][]*Client),
}

func (h *Hub) Register(c *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.clients[c.UserID] = append(h.clients[c.UserID], c)
	logger.Infof("[ws] client registered: %s", c.UserID)
}

func (h *Hub) Unregister(c *Client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	clients := h.clients[c.UserID]
	for i, cl := range clients {
		if cl == c {
			h.clients[c.UserID] = append(clients[:i], clients[i+1:]...)
			break
		}
	}
}

func (h *Hub) BroadcastToUser(userID string, event Event) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	data, _ := json.Marshal(event)
	for _, c := range h.clients[userID] {
		select {
		case c.send <- data:
		default:
		}
	}
}

func (h *Hub) BroadcastAll(event Event) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	data, _ := json.Marshal(event)
	for _, clients := range h.clients {
		for _, c := range clients {
			select {
			case c.send <- data:
			default:
			}
		}
	}
}

// HandleClient runs the read/write pumps for a WebSocket connection.
func HandleClient(c *Client) {
	GlobalHub.Register(c)
	defer GlobalHub.Unregister(c)

	// Write pump
	go func() {
		for msg := range c.send {
			if err := c.Conn.WriteMessage(1, msg); err != nil {
				return
			}
		}
	}()

	// Read pump (keep connection alive, handle pings)
	for {
		_, _, err := c.Conn.ReadMessage()
		if err != nil {
			break
		}
	}
	close(c.send)
}

func NewClient(userID string, conn *websocket.Conn) *Client {
	return &Client{
		UserID: userID,
		Conn:   conn,
		send:   make(chan []byte, 256),
	}
}
