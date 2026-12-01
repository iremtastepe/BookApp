using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BookApp.Infrastructure.Migrations
{
    /// <summary>
    /// Baslangic tarihine hassasiyet (yil / ay-yil / tam tarih / bilinmiyor) ekler: StartedYear, StartedMonth, StartedDay.
    ///
    /// EKLE/DOLDUR (expand): Eski StartedAt sutunu SILINMEZ ve DEGISTIRILMEZ; geriye donuk uyumluluk icin korunur.
    /// Mevcut StartedAt degerleri UTC takvim gunune gore yeni alanlara aktarilir. StartedAt bos olan kayitlarin yeni
    /// alanlari da bos kalir. Hicbir kismi/bilinmeyen tarih icin yapay deger (1 Ocak, ayin 1'i vb.) uretilmez.
    ///
    /// Tum islem tek transaction icindedir; herhangi bir adim hata verirse hicbir degisiklik kalmaz.
    /// </summary>
    public partial class AddUserBookStartedDateComponents : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // 1. On kontrol (hicbir sey degistirmeden): StartedAt degerleri yeni kisitlamalarin kabul ettigi araliktaki
            //    (yil 1-9999, sonlu) bir tarihe donusebiliyor mu? Degilse migration BASLAMADAN durur.
            migrationBuilder.Sql(@"
DO $$
DECLARE
    invalid_count integer;
BEGIN
    SELECT COUNT(*) INTO invalid_count
    FROM ""UserBooks""
    WHERE ""StartedAt"" IS NOT NULL
      AND (
            NOT isfinite(""StartedAt"")
            OR EXTRACT(YEAR FROM (""StartedAt"" AT TIME ZONE 'UTC')) < 1
            OR EXTRACT(YEAR FROM (""StartedAt"" AT TIME ZONE 'UTC')) > 9999
          );

    IF invalid_count > 0 THEN
        RAISE EXCEPTION 'MIGRATION ABORTED: UserBooks tablosunda gecersiz (sonsuz veya 1-9999 yil disi) StartedAt degerine sahip % adet kayit bulundu. Hicbir degisiklik yapilmadi.', invalid_count;
    END IF;
END $$;
");

            // 2. Yeni nullable sutunlar
            migrationBuilder.AddColumn<int>(
                name: "StartedDay",
                table: "UserBooks",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "StartedMonth",
                table: "UserBooks",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "StartedYear",
                table: "UserBooks",
                type: "integer",
                nullable: true);

            // 3. Backfill: yalnizca StartedAt dolu satirlar, UTC takvim gunune gore (DTO'daki ToUtcCalendarDate ile ayni).
            //    StartedAt'in kendisine DOKUNULMAZ. StartedAt bos olan satirlar bos kalir.
            migrationBuilder.Sql(@"
UPDATE ""UserBooks""
SET ""StartedYear""  = CAST(EXTRACT(YEAR  FROM (""StartedAt"" AT TIME ZONE 'UTC')) AS integer),
    ""StartedMonth"" = CAST(EXTRACT(MONTH FROM (""StartedAt"" AT TIME ZONE 'UTC')) AS integer),
    ""StartedDay""   = CAST(EXTRACT(DAY   FROM (""StartedAt"" AT TIME ZONE 'UTC')) AS integer)
WHERE ""StartedAt"" IS NOT NULL;
");

            // 4. Kendi kendini dogrulama: aktarim eksiksiz ve yapay deger uretmeden tamamlandi mi?
            migrationBuilder.Sql(@"
DO $$
DECLARE
    missing_count integer;
    stray_count integer;
    mismatch_count integer;
BEGIN
    -- StartedAt dolu ama yeni alanlardan biri bos kalan satir olmamali
    SELECT COUNT(*) INTO missing_count
    FROM ""UserBooks""
    WHERE ""StartedAt"" IS NOT NULL
      AND (""StartedYear"" IS NULL OR ""StartedMonth"" IS NULL OR ""StartedDay"" IS NULL);

    -- StartedAt bos olan satirin yeni alanlari dolu olmamali (uydurma tarih yok)
    SELECT COUNT(*) INTO stray_count
    FROM ""UserBooks""
    WHERE ""StartedAt"" IS NULL
      AND (""StartedYear"" IS NOT NULL OR ""StartedMonth"" IS NOT NULL OR ""StartedDay"" IS NOT NULL);

    -- Yeni alanlar StartedAt'in UTC takvim gunuyle birebir ayni olmali
    SELECT COUNT(*) INTO mismatch_count
    FROM ""UserBooks""
    WHERE ""StartedAt"" IS NOT NULL
      AND make_date(""StartedYear"", ""StartedMonth"", ""StartedDay"") <> CAST((""StartedAt"" AT TIME ZONE 'UTC') AS date);

    IF missing_count > 0 OR stray_count > 0 OR mismatch_count > 0 THEN
        RAISE EXCEPTION 'MIGRATION ABORTED: StartedAt aktarimi dogrulanamadi (eksik: %, fazladan dolu: %, uyusmayan: %). Tum degisiklikler geri alindi.', missing_count, stray_count, mismatch_count;
    END IF;
END $$;
");

            // 5. Kisitlamalar (Finished* kurallarinin aynisi). Veri aktarildiktan SONRA eklenir.
            migrationBuilder.AddCheckConstraint(
                name: "CK_UserBooks_StartedDate_Hierarchy",
                table: "UserBooks",
                sql: "(\"StartedYear\" IS NULL AND \"StartedMonth\" IS NULL AND \"StartedDay\" IS NULL) OR (\"StartedYear\" IS NOT NULL AND \"StartedMonth\" IS NULL AND \"StartedDay\" IS NULL) OR (\"StartedYear\" IS NOT NULL AND \"StartedMonth\" IS NOT NULL)");

            migrationBuilder.AddCheckConstraint(
                name: "CK_UserBooks_StartedDay_CalendarValid",
                table: "UserBooks",
                sql: "\"StartedDay\" IS NULL OR (\"StartedDay\" >= 1 AND ((\"StartedMonth\" IN (1, 3, 5, 7, 8, 10, 12) AND \"StartedDay\" <= 31) OR (\"StartedMonth\" IN (4, 6, 9, 11) AND \"StartedDay\" <= 30) OR (\"StartedMonth\" = 2 AND ((((\"StartedYear\" % 4 = 0 AND \"StartedYear\" % 100 <> 0) OR (\"StartedYear\" % 400 = 0)) AND \"StartedDay\" <= 29) OR ((NOT ((\"StartedYear\" % 4 = 0 AND \"StartedYear\" % 100 <> 0) OR (\"StartedYear\" % 400 = 0))) AND \"StartedDay\" <= 28)))))");

            migrationBuilder.AddCheckConstraint(
                name: "CK_UserBooks_StartedMonth_Range",
                table: "UserBooks",
                sql: "\"StartedMonth\" IS NULL OR (\"StartedMonth\" >= 1 AND \"StartedMonth\" <= 12)");

            migrationBuilder.AddCheckConstraint(
                name: "CK_UserBooks_StartedYear_Range",
                table: "UserBooks",
                sql: "\"StartedYear\" IS NULL OR (\"StartedYear\" >= 1 AND \"StartedYear\" <= 9999)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // 1. Veri kaybi korumasi: StartedAt yalnizca TAM tarihi tasiyabilir. Yeni kodla kaydedilmis kismi
            //    baslangic tarihi (yalniz yil veya ay-yil) varsa geri alma, bunlari SESSIZCE silmek yerine DURUR.
            //    (Bu kayitlar once disari aktarilmali / bilincli karar verilmelidir.)
            migrationBuilder.Sql(@"
DO $$
DECLARE
    partial_count integer;
BEGIN
    SELECT COUNT(*) INTO partial_count
    FROM ""UserBooks""
    WHERE ""StartedYear"" IS NOT NULL AND ""StartedDay"" IS NULL;

    IF partial_count > 0 THEN
        RAISE EXCEPTION 'MIGRATION DOWN ABORTED: % adet kayitta kismi baslangic tarihi (yalniz yil veya ay-yil) var; eski StartedAt alani bunlari temsil edemez ve geri alma bu verileri silerdi. Once bu kayitlari disari aktarin ve bilincli karar verin.', partial_count;
    END IF;
END $$;
");

            // 2. Yeni kodla yazilmis TAM tarihler StartedAt'e yansimamissa (veya gun farkliysa) StartedAt'i bilesenlerden
            //    esitle. Zaten ayni gune isaret eden StartedAt degerlerinin saat bilgisi korunur (dokunulmaz).
            migrationBuilder.Sql(@"
UPDATE ""UserBooks""
SET ""StartedAt"" = make_timestamptz(""StartedYear"", ""StartedMonth"", ""StartedDay"", 0, 0, 0, 'UTC')
WHERE ""StartedDay"" IS NOT NULL
  AND (""StartedAt"" IS NULL
       OR CAST((""StartedAt"" AT TIME ZONE 'UTC') AS date) <> make_date(""StartedYear"", ""StartedMonth"", ""StartedDay""));
");

            migrationBuilder.DropCheckConstraint(
                name: "CK_UserBooks_StartedDate_Hierarchy",
                table: "UserBooks");

            migrationBuilder.DropCheckConstraint(
                name: "CK_UserBooks_StartedDay_CalendarValid",
                table: "UserBooks");

            migrationBuilder.DropCheckConstraint(
                name: "CK_UserBooks_StartedMonth_Range",
                table: "UserBooks");

            migrationBuilder.DropCheckConstraint(
                name: "CK_UserBooks_StartedYear_Range",
                table: "UserBooks");

            migrationBuilder.DropColumn(
                name: "StartedDay",
                table: "UserBooks");

            migrationBuilder.DropColumn(
                name: "StartedMonth",
                table: "UserBooks");

            migrationBuilder.DropColumn(
                name: "StartedYear",
                table: "UserBooks");
        }
    }
}
