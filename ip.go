package main

import (
	"net"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// IP 展示当前访问者的网络信息
func IP(c *gin.Context) {
	headers := []struct {
		Name  string
		Value string
	}{
		{Name: "User-Agent", Value: c.GetHeader("User-Agent")},
		{Name: "Accept-Language", Value: c.GetHeader("Accept-Language")},
		{Name: "Accept-Encoding", Value: c.GetHeader("Accept-Encoding")},
		{Name: "Referer", Value: c.GetHeader("Referer")},
		{Name: "X-Forwarded-For", Value: c.GetHeader("X-Forwarded-For")},
		{Name: "X-Real-IP", Value: c.GetHeader("X-Real-IP")},
	}

	c.HTML(http.StatusOK, "ip.html", gin.H{
		"ClientIP":  resolveClientIP(c),
		"RemoteAddr": c.Request.RemoteAddr,
		"Method":    c.Request.Method,
		"Host":      c.Request.Host,
		"Headers":   headers,
	})
}

func resolveClientIP(c *gin.Context) string {
	if xff := c.GetHeader("X-Forwarded-For"); xff != "" {
		parts := strings.Split(xff, ",")
		ip := strings.TrimSpace(parts[0])
		if ip != "" {
			return ip
		}
	}
	if xri := strings.TrimSpace(c.GetHeader("X-Real-IP")); xri != "" {
		return xri
	}

	ip := c.ClientIP()
	if host, _, err := net.SplitHostPort(ip); err == nil {
		return host
	}
	return ip
}
