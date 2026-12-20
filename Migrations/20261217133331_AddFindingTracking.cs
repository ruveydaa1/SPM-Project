using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace UserManagement.Migrations
{
    /// <inheritdoc />
    public partial class AddFindingTracking : Migration
    {
        /// <inheritdoc />

        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // 1. Önce takip tablosunu oluştur.
            migrationBuilder.CreateTable(
                name: "finding_trackings",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy",
                            NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    asset_id = table.Column<int>(type: "integer", nullable: false),
                    fingerprint = table.Column<string>(
                        type: "character varying(1000)",
                        maxLength: 1000,
                        nullable: false),
                    approval_status = table.Column<string>(
                        type: "character varying(50)",
                        maxLength: 50,
                        nullable: false,
                        defaultValue: "Pending"),
                    reviewed_by_user_id = table.Column<int>(
                        type: "integer",
                        nullable: true),
                    reviewed_at = table.Column<DateTime>(
                        type: "timestamp with time zone",
                        nullable: true),
                    rejection_reason = table.Column<string>(
                        type: "character varying(2000)",
                        maxLength: 2000,
                        nullable: true),
                    first_seen_at = table.Column<DateTime>(
                        type: "timestamp with time zone",
                        nullable: false),
                    last_seen_at = table.Column<DateTime>(
                        type: "timestamp with time zone",
                        nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_finding_trackings", x => x.Id);

                    table.ForeignKey(
                        name: "FK_finding_trackings_assets_asset_id",
                        column: x => x.asset_id,
                        principalTable: "assets",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);

                    table.ForeignKey(
                        name: "FK_finding_trackings_users_reviewed_by_user_id",
                        column: x => x.reviewed_by_user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.SetNull);
                });

            // 2. Finding alanlarını geçici olarak nullable ekle.
            migrationBuilder.AddColumn<int>(
                name: "finding_tracking_id",
                table: "findings",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "occurrence_type",
                table: "findings",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "New");

            // 3. Eski bulgular için fingerprint oluştur ve
            // aynı asset + fingerprint kayıtlarını grupla.
            migrationBuilder.Sql(
                """
        INSERT INTO finding_trackings
            (asset_id, fingerprint, approval_status,
             first_seen_at, last_seen_at)
        SELECT
            grouped.asset_id,
            grouped.fingerprint,
            'Pending',
            grouped.first_seen_at,
            grouped.last_seen_at
        FROM
        (
            SELECT
                f.asset_id,
                md5(
                    replace(trim(coalesce(sr.scanner, '')), '|', '||') || '|' ||
                    replace(trim(coalesce(f.category, '')), '|', '||') || '|' ||
                    replace(trim(coalesce(f.check_id, '')), '|', '||') || '|' ||
                    replace(trim(coalesce(f.identifier_type, '')), '|', '||') || '|' ||
                    replace(trim(coalesce(f.identifier, '')), '|', '||') || '|' ||
                    replace(trim(coalesce(f.path, '')), '|', '||') || '|' ||
                    replace(trim(coalesce(f.package_name, '')), '|', '||')
                ) AS fingerprint,
                MIN(f.created_at) AS first_seen_at,
                MAX(f.created_at) AS last_seen_at
            FROM findings f
            INNER JOIN scan_runs sr ON sr.id = f.scan_run_id
            GROUP BY
                f.asset_id,
                md5(
                    replace(trim(coalesce(sr.scanner, '')), '|', '||') || '|' ||
                    replace(trim(coalesce(f.category, '')), '|', '||') || '|' ||
                    replace(trim(coalesce(f.check_id, '')), '|', '||') || '|' ||
                    replace(trim(coalesce(f.identifier_type, '')), '|', '||') || '|' ||
                    replace(trim(coalesce(f.identifier, '')), '|', '||') || '|' ||
                    replace(trim(coalesce(f.path, '')), '|', '||') || '|' ||
                    replace(trim(coalesce(f.package_name, '')), '|', '||')
                )
        ) AS grouped;
        """);

            // 4. Eski Finding kayıtlarını oluşturulan takip kayıtlarına bağla.
            migrationBuilder.Sql(
                """
        UPDATE findings f
        SET finding_tracking_id = ft."Id"
        FROM scan_runs sr, finding_trackings ft
        WHERE sr.id = f.scan_run_id
          AND ft.asset_id = f.asset_id
          AND ft.fingerprint = md5(
                replace(trim(coalesce(sr.scanner, '')), '|', '||') || '|' ||
                replace(trim(coalesce(f.category, '')), '|', '||') || '|' ||
                replace(trim(coalesce(f.check_id, '')), '|', '||') || '|' ||
                replace(trim(coalesce(f.identifier_type, '')), '|', '||') || '|' ||
                replace(trim(coalesce(f.identifier, '')), '|', '||') || '|' ||
                replace(trim(coalesce(f.path, '')), '|', '||') || '|' ||
                replace(trim(coalesce(f.package_name, '')), '|', '||')
          );
        """);

            // 5. Eski bulguların New / Recurrent değerlerini belirle.
            migrationBuilder.Sql(
                """
        WITH ranked_findings AS
        (
            SELECT
                id,
                ROW_NUMBER() OVER (
                    PARTITION BY finding_tracking_id
                    ORDER BY created_at, id
                ) AS occurrence_number
            FROM findings
        )
        UPDATE findings f
        SET occurrence_type =
            CASE
                WHEN rf.occurrence_number = 1 THEN 'New'
                ELSE 'Recurrent'
            END
        FROM ranked_findings rf
        WHERE rf.id = f.id;
        """);

            // 6. Artık her eski bulgu takip kaydına bağlı.
            // Kolonu zorunlu hale getir.
            migrationBuilder.AlterColumn<int>(
                name: "finding_tracking_id",
                table: "findings",
                type: "integer",
                nullable: false,
                oldClrType: typeof(int),
                oldType: "integer",
                oldNullable: true);

            // 7. Index ve foreign key oluştur.
            migrationBuilder.CreateIndex(
                name: "IX_findings_finding_tracking_id",
                table: "findings",
                column: "finding_tracking_id");

            migrationBuilder.CreateIndex(
                name: "IX_finding_trackings_asset_id_fingerprint",
                table: "finding_trackings",
                columns: new[] { "asset_id", "fingerprint" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_finding_trackings_reviewed_by_user_id",
                table: "finding_trackings",
                column: "reviewed_by_user_id");

            migrationBuilder.AddForeignKey(
                name: "FK_findings_finding_trackings_finding_tracking_id",
                table: "findings",
                column: "finding_tracking_id",
                principalTable: "finding_trackings",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_findings_finding_trackings_finding_tracking_id",
                table: "findings");

            migrationBuilder.DropTable(
                name: "finding_trackings");

            migrationBuilder.DropIndex(
                name: "IX_findings_finding_tracking_id",
                table: "findings");

            migrationBuilder.DropColumn(
                name: "finding_tracking_id",
                table: "findings");

            migrationBuilder.DropColumn(
                name: "occurrence_type",
                table: "findings");
        }
    }
}
