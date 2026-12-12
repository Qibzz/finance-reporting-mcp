CREATE TABLE "mcp_oauth_tokens" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"code" text,
	"access_token" text,
	"refresh_token" text,
	"code_challenge" text,
	"code_challenge_method" text,
	"client_id" text DEFAULT 'mcp-default-client',
	"redirect_uri" text,
	"expires_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "mcp_oauth_tokens_code_unique" UNIQUE("code"),
	CONSTRAINT "mcp_oauth_tokens_access_token_unique" UNIQUE("access_token"),
	CONSTRAINT "mcp_oauth_tokens_refresh_token_unique" UNIQUE("refresh_token")
);
--> statement-breakpoint
ALTER TABLE "mcp_oauth_tokens" ADD CONSTRAINT "mcp_oauth_tokens_user_id_User_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;