INSERT INTO settings (id, theme_color) VALUES (1, '#007aff') ON CONFLICT(id) DO UPDATE SET theme_color = '#007aff';
