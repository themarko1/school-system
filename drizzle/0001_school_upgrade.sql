CREATE TABLE "announcements" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"audience" text DEFAULT 'ALL' NOT NULL,
	"section_id" integer,
	"pinned" boolean DEFAULT false NOT NULL,
	"expires_on" date,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "calendar_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"kind" text DEFAULT 'EVENT' NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL
);
--> statement-breakpoint
CREATE TABLE "enrollments" (
	"student_id" uuid NOT NULL,
	"academic_year_id" integer NOT NULL,
	"section_id" integer NOT NULL,
	"outcome" text DEFAULT '' NOT NULL,
	"final_average" numeric(5, 2),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "enrollments_student_id_academic_year_id_pk" PRIMARY KEY("student_id","academic_year_id")
);
--> statement-breakpoint
CREATE TABLE "periods" (
	"id" serial PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"starts_at" text NOT NULL,
	"ends_at" text NOT NULL,
	"is_break" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "result_releases" (
	"section_id" integer NOT NULL,
	"term" smallint NOT NULL,
	"published_at" timestamp with time zone,
	"locked_at" timestamp with time zone,
	"updated_by" uuid,
	CONSTRAINT "result_releases_section_id_term_pk" PRIMARY KEY("section_id","term")
);
--> statement-breakpoint
CREATE TABLE "timetable_slots" (
	"section_id" integer NOT NULL,
	"day" smallint NOT NULL,
	"period_id" integer NOT NULL,
	"subject_id" integer NOT NULL,
	CONSTRAINT "timetable_slots_section_id_day_period_id_pk" PRIMARY KEY("section_id","day","period_id")
);
--> statement-breakpoint
ALTER TABLE "charges" ADD COLUMN "waived" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_releases" ADD CONSTRAINT "result_releases_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "result_releases" ADD CONSTRAINT "result_releases_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_slots" ADD CONSTRAINT "timetable_slots_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_slots" ADD CONSTRAINT "timetable_slots_period_id_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."periods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetable_slots" ADD CONSTRAINT "timetable_slots_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "announcements_created_idx" ON "announcements" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "calendar_events_title_start_key" ON "calendar_events" USING btree ("title","starts_on");--> statement-breakpoint
CREATE INDEX "enrollments_section_idx" ON "enrollments" USING btree ("section_id");--> statement-breakpoint
CREATE INDEX "audit_entity_idx" ON "audit_logs" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "gate_scans_student_idx" ON "gate_scans" USING btree ("student_id","local_date");--> statement-breakpoint
CREATE INDEX "student_guardians_guardian_idx" ON "student_guardians" USING btree ("guardian_id");--> statement-breakpoint
-- Keep each student's current class as the first history entry.
INSERT INTO "enrollments" ("student_id", "academic_year_id", "section_id", "outcome")
SELECT st."id", s."academic_year_id", s."id", CASE st."status" WHEN 'GRADUATED' THEN 'GRADUATED' WHEN 'ACTIVE' THEN '' ELSE 'LEFT' END
FROM "students" st JOIN "sections" s ON s."id" = st."section_id"
ON CONFLICT DO NOTHING;--> statement-breakpoint
-- Rebuild earlier years from the class each mark was earned in.
INSERT INTO "enrollments" ("student_id", "academic_year_id", "section_id")
SELECT DISTINCT ON (m."student_id", s."academic_year_id") m."student_id", s."academic_year_id", s."id"
FROM "marks" m JOIN "sections" s ON s."id" = m."section_id"
ORDER BY m."student_id", s."academic_year_id", m."updated_at" DESC
ON CONFLICT DO NOTHING;--> statement-breakpoint
-- Parents could already see these results, so they stay visible after the upgrade.
INSERT INTO "result_releases" ("section_id", "term", "published_at")
SELECT DISTINCT "section_id", "term", now() FROM "marks"
ON CONFLICT DO NOTHING;
