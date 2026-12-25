using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace UserManagement.Migrations
{
    /// <inheritdoc />
    public partial class AddFindingStatusChangeRequests : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_finding_trackings_users_reviewed_by_user_id",
                table: "finding_trackings");

            migrationBuilder.DropIndex(
                name: "IX_finding_trackings_reviewed_by_user_id",
                table: "finding_trackings");

            migrationBuilder.DropColumn(
                name: "approval_status",
                table: "finding_trackings");

            migrationBuilder.DropColumn(
                name: "rejection_reason",
                table: "finding_trackings");

            migrationBuilder.DropColumn(
                name: "reviewed_at",
                table: "finding_trackings");

            migrationBuilder.DropColumn(
                name: "reviewed_by_user_id",
                table: "finding_trackings");

            migrationBuilder.CreateTable(
                name: "finding_status_change_requests",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    finding_id = table.Column<int>(type: "integer", nullable: false),
                    current_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    requested_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    request_reason = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    requested_by_user_id = table.Column<int>(type: "integer", nullable: false),
                    requested_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    approval_status = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false, defaultValue: "Pending"),
                    reviewed_by_user_id = table.Column<int>(type: "integer", nullable: true),
                    reviewed_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    decision_reason = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_finding_status_change_requests", x => x.id);
                    table.ForeignKey(
                        name: "FK_finding_status_change_requests_findings_finding_id",
                        column: x => x.finding_id,
                        principalTable: "findings",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_finding_status_change_requests_users_requested_by_user_id",
                        column: x => x.requested_by_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_finding_status_change_requests_users_reviewed_by_user_id",
                        column: x => x.reviewed_by_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_finding_status_change_requests_approval_status",
                table: "finding_status_change_requests",
                column: "approval_status");

            migrationBuilder.CreateIndex(
                name: "IX_finding_status_change_requests_finding_id",
                table: "finding_status_change_requests",
                column: "finding_id",
                unique: true,
                filter: "\"approval_status\" = 'Pending'");

            migrationBuilder.CreateIndex(
                name: "IX_finding_status_change_requests_requested_by_user_id",
                table: "finding_status_change_requests",
                column: "requested_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_finding_status_change_requests_reviewed_by_user_id",
                table: "finding_status_change_requests",
                column: "reviewed_by_user_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "finding_status_change_requests");

            migrationBuilder.AddColumn<string>(
                name: "approval_status",
                table: "finding_trackings",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "Pending");

            migrationBuilder.AddColumn<string>(
                name: "rejection_reason",
                table: "finding_trackings",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "reviewed_at",
                table: "finding_trackings",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "reviewed_by_user_id",
                table: "finding_trackings",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_finding_trackings_reviewed_by_user_id",
                table: "finding_trackings",
                column: "reviewed_by_user_id");

            migrationBuilder.AddForeignKey(
                name: "FK_finding_trackings_users_reviewed_by_user_id",
                table: "finding_trackings",
                column: "reviewed_by_user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);
        }
    }
}
