package main

import (
	"fmt"
	"html"
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
)

var (
	sizePattern = regexp.MustCompile(`^(\d{1,4})(?:x(\d{1,4}))?$`)
	hexColorPattern = regexp.MustCompile(`(?i)^([0-9a-f]{3}|[0-9a-f]{6})$`)
)

// Placeholder 渲染 SVG 占位图配置页
func Placeholder(c *gin.Context) {
	c.HTML(http.StatusOK, "placeholder.html", nil)
}

// PlaceholderSVG 按宽高生成 SVG 占位图
// 路径: /ph/:size  例如 /ph/800x200?t=hello&bg=CCCCCC&fg=FFFFFF
func PlaceholderSVG(c *gin.Context) {
	size := c.Param("size")
	matches := sizePattern.FindStringSubmatch(size)
	if matches == nil {
		c.String(http.StatusBadRequest, "invalid size, expect /ph/{width}x{height}")
		return
	}

	width, _ := strconv.Atoi(matches[1])
	height := width
	if matches[2] != "" {
		height, _ = strconv.Atoi(matches[2])
	}
	if width < 1 || width > 4000 || height < 1 || height > 4000 {
		c.String(http.StatusBadRequest, "width and height must be between 1 and 4000")
		return
	}

	text := c.DefaultQuery("t", fmt.Sprintf("%dx%d", width, height))
	if len([]rune(text)) > 50 {
		text = string([]rune(text)[:50])
	}
	bg := normalizeHexColor(c.DefaultQuery("bg", "CCCCCC"), "CCCCCC")
	fg := normalizeHexColor(c.DefaultQuery("fg", "FFFFFF"), "FFFFFF")

	fontSize := width / 10
	if height < width {
		fontSize = height / 10
	}
	if fontSize < 12 {
		fontSize = 12
	}
	if fontSize > 72 {
		fontSize = 72
	}

	svg := fmt.Sprintf(
		`<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">`+
			`<rect fill="#%s" width="%d" height="%d"/>`+
			`<text fill="#%s" font-family="sans-serif" font-size="%d" `+
			`x="50%%" y="50%%" dominant-baseline="middle" text-anchor="middle">%s</text>`+
			`</svg>`,
		width, height, width, height,
		bg, width, height,
		fg, fontSize, html.EscapeString(text),
	)

	c.Header("Cache-Control", "public, max-age=86400")
	c.Data(http.StatusOK, "image/svg+xml; charset=utf-8", []byte(svg))
}

func normalizeHexColor(value, fallback string) string {
	value = strings.TrimPrefix(strings.TrimSpace(value), "#")
	if !hexColorPattern.MatchString(value) {
		return fallback
	}
	return value
}
