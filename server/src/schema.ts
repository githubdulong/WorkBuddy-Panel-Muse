// 持久化设置：单行表（id=1）。面板地址/密码与主题、语言存服务端，
// 不再只靠浏览器 localStorage（webview 存储会被系统清理，导致隔天要重填）。
// 读写都走 owner-only action；分享副本里对方是自己副本的所有者，存自己的。
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  base: text("base").notNull().default(""),
  key: text("key").notNull().default(""),
  themeColor: text("theme_color").notNull().default(""),
  themeMode: text("theme_mode").notNull().default(""),
  lang: text("lang").notNull().default(""),
  updatedAt: integer("updated_at").notNull().default(0),
});
