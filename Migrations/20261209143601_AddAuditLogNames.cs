
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace UserManagement.Migrations
{
    /// <inheritdoc />
    public partial class AddAuditLogNames : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "entity_name",
                table: "audit_logs",
                type: "character varying(500)",
                maxLength: 500,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "user_name",
                table: "audit_logs",
                type: "character varying(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "");

            migrationBuilder.Sql("""
                UPDATE audit_logs a
                SET user_name = COALESCE(
                    (
                        SELECT u.first_name || ' ' || u.last_name
                        FROM users u
                        WHERE u.id = a.user_id
                    ),
                    'System'
                );

                UPDATE audit_logs a
                SET entity_name = CASE
                    WHEN LOWER(a.entity_type) = 'asset' THEN
                        COALESCE(
                            (
                                SELECT ast.name
                                FROM assets ast
                                WHERE ast.id = a.entity_id
                            ),
                            'Asset #' || a.entity_id::text
                        )
                    WHEN LOWER(a.entity_type) = 'user' THEN
                        COALESCE(
                            (
                                SELECT u.first_name || ' ' || u.last_name
                                FROM users u
                                WHERE u.id = a.entity_id
                            ),
                            'User #' || a.entity_id::text
                        )
                    WHEN LOWER(a.entity_type) IN ('scan', 'scanrun') THEN
                        COALESCE(
                            (
                                SELECT ast.name
                                FROM scan_runs sr
                                INNER JOIN assets ast ON ast.id = sr.asset_id
                                WHERE sr.id = a.entity_id
                            ),
                            'ScanRun #' || a.entity_id::text
                        )
                    ELSE
                        COALESCE(
                            a.entity_type || ' #' || a.entity_id::text,
                            a.entity_type
                        )
                END;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "entity_name",
                table: "audit_logs");

            migrationBuilder.DropColumn(
                name: "user_name",
                table: "audit_logs");
        }
    }
}
