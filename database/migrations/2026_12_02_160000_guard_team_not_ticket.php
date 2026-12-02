<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const MSG = 'Perlombaan tim tidak boleh memakai pendaftaran tiket.';

    public function up(): void
    {
        $driver = DB::getDriverName();
        $msg = self::MSG;

        if ($driver === 'sqlite') {
            DB::unprepared("DROP TRIGGER IF EXISTS events_team_no_ticket_ins");
            DB::unprepared("DROP TRIGGER IF EXISTS events_team_no_ticket_upd");
            DB::unprepared("CREATE TRIGGER events_team_no_ticket_ins BEFORE INSERT ON events
                WHEN NEW.competition_type = 'team' AND NEW.registration_method = 'ticket'
                BEGIN SELECT RAISE(ABORT, '$msg'); END");
            DB::unprepared("CREATE TRIGGER events_team_no_ticket_upd BEFORE UPDATE ON events
                WHEN NEW.competition_type = 'team' AND NEW.registration_method = 'ticket'
                AND (OLD.competition_type IS NOT NEW.competition_type OR OLD.registration_method IS NOT NEW.registration_method)
                BEGIN SELECT RAISE(ABORT, '$msg'); END");

            return;
        }

        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            DB::unprepared('DROP TRIGGER IF EXISTS events_team_no_ticket_ins');
            DB::unprepared('DROP TRIGGER IF EXISTS events_team_no_ticket_upd');
            DB::unprepared("CREATE TRIGGER events_team_no_ticket_ins BEFORE INSERT ON events FOR EACH ROW
                BEGIN
                    IF NEW.competition_type = 'team' AND NEW.registration_method = 'ticket' THEN
                        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '$msg';
                    END IF;
                END");
            DB::unprepared("CREATE TRIGGER events_team_no_ticket_upd BEFORE UPDATE ON events FOR EACH ROW
                BEGIN
                    IF NEW.competition_type = 'team' AND NEW.registration_method = 'ticket'
                       AND (NOT (OLD.competition_type <=> NEW.competition_type) OR NOT (OLD.registration_method <=> NEW.registration_method)) THEN
                        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '$msg';
                    END IF;
                END");
        }
        // Driver lain: hanya penjaga di model yang berlaku.
    }

    public function down(): void
    {
        if (in_array(DB::getDriverName(), ['sqlite', 'mysql', 'mariadb'], true)) {
            DB::unprepared('DROP TRIGGER IF EXISTS events_team_no_ticket_ins');
            DB::unprepared('DROP TRIGGER IF EXISTS events_team_no_ticket_upd');
        }
    }
};
