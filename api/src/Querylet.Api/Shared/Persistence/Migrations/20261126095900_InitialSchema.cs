using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Querylet.Api.Shared.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "accounts",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    display_name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    email = table.Column<string>(type: "character varying(320)", maxLength: 320, nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    last_sign_in_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_accounts", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "collections",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    normalized_name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_collections", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "queries",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    collection_id = table.Column<Guid>(type: "uuid", nullable: true),
                    title = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    sql = table.Column<string>(type: "text", nullable: false),
                    dialect = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false),
                    case_data_types = table.Column<bool>(type: "boolean", nullable: false),
                    indentation = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    keyword_case = table.Column<string>(type: "character varying(5)", maxLength: 5, nullable: false),
                    lines_between_statements = table.Column<short>(type: "smallint", nullable: false),
                    logical_operator = table.Column<string>(type: "character varying(6)", maxLength: 6, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_queries", x => x.id);
                    table.CheckConstraint("ck_queries_dialect", "dialect IN ('postgresql', 'mysql', 'mariadb', 'sqlite', 'tsql', 'oracle', 'db2')");
                    table.CheckConstraint("ck_queries_indentation", "indentation IN ('2', '4', 'tab')");
                    table.CheckConstraint("ck_queries_keyword_case", "keyword_case IN ('upper', 'lower')");
                    table.CheckConstraint("ck_queries_lines_between_statements", "lines_between_statements IN (1, 2)");
                    table.CheckConstraint("ck_queries_logical_operator", "logical_operator IN ('before', 'after')");
                });

            migrationBuilder.CreateTable(
                name: "shares",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    token = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    query_id = table.Column<Guid>(type: "uuid", nullable: true),
                    account_id = table.Column<Guid>(type: "uuid", nullable: true),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    revoked_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    revocation_reason = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_shares", x => x.id);
                    table.CheckConstraint("ck_shares_active_has_owner", "revoked_at IS NOT NULL OR (query_id IS NOT NULL AND account_id IS NOT NULL)");
                    table.CheckConstraint("ck_shares_revocation_consistent", "(revoked_at IS NULL) = (revocation_reason IS NULL)");
                    table.CheckConstraint("ck_shares_revocation_reason", "revocation_reason IN ('revoked','query_deleted','account_deleted')");
                });

            migrationBuilder.CreateTable(
                name: "external_identities",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    account_id = table.Column<Guid>(type: "uuid", nullable: false),
                    provider = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    provider_user_id = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    email = table.Column<string>(type: "character varying(320)", maxLength: 320, nullable: true),
                    email_verified = table.Column<bool>(type: "boolean", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_external_identities", x => x.id);
                    table.CheckConstraint("ck_external_identities_provider", "provider IN ('google','github')");
                    table.ForeignKey(
                        name: "fk_external_identities_accounts_account_id",
                        column: x => x.account_id,
                        principalTable: "accounts",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_collections_account_id_normalized_name",
                table: "collections",
                columns: new[] { "account_id", "normalized_name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_collections_account_id_updated_at_id",
                table: "collections",
                columns: new[] { "account_id", "updated_at", "id" },
                descending: new[] { false, true, true });

            migrationBuilder.CreateIndex(
                name: "ix_external_identities_account_id",
                table: "external_identities",
                column: "account_id");

            migrationBuilder.CreateIndex(
                name: "ix_external_identities_provider_provider_user_id",
                table: "external_identities",
                columns: new[] { "provider", "provider_user_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_queries_account_id_collection_id_updated_at_id",
                table: "queries",
                columns: new[] { "account_id", "collection_id", "updated_at", "id" },
                descending: new[] { false, false, true, true });

            migrationBuilder.CreateIndex(
                name: "ix_queries_account_id_updated_at_id",
                table: "queries",
                columns: new[] { "account_id", "updated_at", "id" },
                descending: new[] { false, true, true });

            migrationBuilder.CreateIndex(
                name: "ix_shares_account_id",
                table: "shares",
                column: "account_id");

            migrationBuilder.CreateIndex(
                name: "ix_shares_token",
                table: "shares",
                column: "token",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ux_shares_active_query",
                table: "shares",
                column: "query_id",
                unique: true,
                filter: "revoked_at IS NULL");

            // Foreign keys across modules live only in the schema, so module code never
            // references another module's entities (ADR-0009).
            migrationBuilder.AddForeignKey(
                name: "fk_collections_accounts_account_id",
                table: "collections",
                column: "account_id",
                principalTable: "accounts",
                principalColumn: "id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "fk_queries_accounts_account_id",
                table: "queries",
                column: "account_id",
                principalTable: "accounts",
                principalColumn: "id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "fk_queries_collections_collection_id",
                table: "queries",
                column: "collection_id",
                principalTable: "collections",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "fk_shares_queries_query_id",
                table: "shares",
                column: "query_id",
                principalTable: "queries",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "fk_shares_accounts_account_id",
                table: "shares",
                column: "account_id",
                principalTable: "accounts",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            // Account linking looks up verified emails case-insensitively (FR-003).
            migrationBuilder.Sql(
                "CREATE INDEX ix_external_identities_verified_email ON external_identities (lower(email)) WHERE email_verified;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP INDEX IF EXISTS ix_external_identities_verified_email;");
            migrationBuilder.DropForeignKey(name: "fk_shares_accounts_account_id", table: "shares");
            migrationBuilder.DropForeignKey(name: "fk_shares_queries_query_id", table: "shares");
            migrationBuilder.DropForeignKey(name: "fk_queries_collections_collection_id", table: "queries");
            migrationBuilder.DropForeignKey(name: "fk_queries_accounts_account_id", table: "queries");
            migrationBuilder.DropForeignKey(name: "fk_collections_accounts_account_id", table: "collections");

            migrationBuilder.DropTable(
                name: "collections");

            migrationBuilder.DropTable(
                name: "external_identities");

            migrationBuilder.DropTable(
                name: "queries");

            migrationBuilder.DropTable(
                name: "shares");

            migrationBuilder.DropTable(
                name: "accounts");
        }
    }
}
