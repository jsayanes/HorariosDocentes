import type { SupabaseClient } from "@supabase/supabase-js";
import type { ScheduleRepository } from "@/domain/schedule/repository";
import type { AcademicYear, AcademicYearId, BaseClass, BaseClassId, CatalogSnapshot, GroupId, Institution, InstitutionId, Location, LocationId, ScheduleGridSettings, ScheduleSnapshot, StudentGroup, Subject, SubjectId, TimeSlot, TimeSlotId, WeeklyChange, WeeklyChangeId } from "@/domain/schedule/types";
import type { WeekStart } from "@/domain/schedule/value-objects/week-start";
import type { Database, Json } from "./database.types";
import { fromAcademicYearRow, fromBaseClassRow, fromInstitutionRow, fromLocationRow, fromScheduleGridSettingsRow, fromStudentGroupRow, fromSubjectRow, fromTimeSlotRow, fromWeeklyChangeRow, toAcademicYearInsert, toBaseClassInsert, toInstitutionInsert, toLocationInsert, toScheduleGridSettingsInsert, toStudentGroupInsert, toSubjectInsert, toTimeSlotInsert, toWeeklyChangeInsert } from "./mappers/supabase-schedule-mappers";
import { mapSupabaseRepositoryError } from "./supabase-repository-error-mapper";

const DEFAULT_SETTINGS: ScheduleGridSettings = { activeDays: ["monday", "tuesday", "wednesday", "thursday", "friday"] };
const jsonValue = (value: unknown): Json => JSON.parse(JSON.stringify(value));
const toSnapshotPayload = (snapshot: ScheduleSnapshot, userId: string): Json => jsonValue({
  academicYears: snapshot.academicYears.map((value) => toAcademicYearInsert(value, userId)),
  locations: snapshot.locations.map((value) => toLocationInsert(value, userId)),
  institutions: snapshot.institutions.map((value) => toInstitutionInsert(value, userId)),
  subjects: snapshot.subjects.map((value) => toSubjectInsert(value, userId)),
  groups: snapshot.groups.map((value) => toStudentGroupInsert(value, userId)),
  timeSlots: snapshot.timeSlots.map((value) => toTimeSlotInsert(value, userId)),
  baseClasses: snapshot.baseClasses.map((value) => toBaseClassInsert(value, userId)),
  weeklyChanges: snapshot.weeklyChanges.map((value) => toWeeklyChangeInsert(value, userId)),
});

/** Cliente cloud: snapshot completo de aplicación, no snapshot transaccional PostgreSQL. */
export class CloudScheduleRepository implements ScheduleRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}
  private async user(): Promise<string> { const { data, error } = await this.client.auth.getUser(); if (error || !data.user) throw mapSupabaseRepositoryError("getAuthenticatedUser", error ?? new Error("AUTHENTICATED_USER_REQUIRED")); return data.user.id; }
  private async rows<T>(operation:string, request: PromiseLike<{data:T[]|null;error:unknown}>):Promise<T[]> { const {data,error}=await request; if(error) throw mapSupabaseRepositoryError(operation,error); return data??[]; }
  private async one<T>(operation:string, request: PromiseLike<{data:T|null;error:unknown}>):Promise<T|null> { const {data,error}=await request; if(error) throw mapSupabaseRepositoryError(operation,error); return data; }
  async getScheduleGridSettings(){const u=await this.user(); const r=await this.one("getScheduleGridSettings",this.client.from("schedule_grid_settings").select("*").eq("user_id",u).maybeSingle()); return r?fromScheduleGridSettingsRow(r):structuredClone(DEFAULT_SETTINGS);}
  async saveScheduleGridSettings(v:ScheduleGridSettings){const u=await this.user(); const {error}=await this.client.from("schedule_grid_settings").upsert(toScheduleGridSettingsInsert(v,u),{onConflict:"user_id"});if(error)throw mapSupabaseRepositoryError("saveScheduleGridSettings",error);}
  async listAcademicYears(){const u=await this.user();return (await this.rows("listAcademicYears",this.client.from("academic_years").select("*").eq("user_id",u).order("year",{ascending:false}).order("name").order("id"))).map(fromAcademicYearRow)}
  async findAcademicYear(id:AcademicYearId){const u=await this.user();const r=await this.one("findAcademicYear",this.client.from("academic_years").select("*").eq("user_id",u).eq("id",id).maybeSingle());return r?fromAcademicYearRow(r):null}
  async saveAcademicYear(v:AcademicYear){const u=await this.user();const{error}=await this.client.from("academic_years").upsert(toAcademicYearInsert(v,u),{onConflict:"user_id,id"});if(error)throw mapSupabaseRepositoryError("saveAcademicYear",error)}
  async deleteAcademicYear(id:AcademicYearId){const u=await this.user();const{error}=await this.client.from("academic_years").delete().eq("user_id",u).eq("id",id);if(error)throw mapSupabaseRepositoryError("deleteAcademicYear",error)}
  async listLocations(){const u=await this.user();return (await this.rows("listLocations",this.client.from("locations").select("*").eq("user_id",u).order("name").order("id"))).map(fromLocationRow)}
  async findLocation(id:LocationId){const u=await this.user();const r=await this.one("findLocation",this.client.from("locations").select("*").eq("user_id",u).eq("id",id).maybeSingle());return r?fromLocationRow(r):null}
  async saveLocation(v:Location){const u=await this.user();const{error}=await this.client.from("locations").upsert(toLocationInsert(v,u),{onConflict:"user_id,id"});if(error)throw mapSupabaseRepositoryError("saveLocation",error)}
  async deleteLocation(id:LocationId){const u=await this.user();const{error}=await this.client.from("locations").delete().eq("user_id",u).eq("id",id);if(error)throw mapSupabaseRepositoryError("deleteLocation",error)}
  async listInstitutions(){const u=await this.user();return (await this.rows("listInstitutions",this.client.from("institutions").select("*").eq("user_id",u).order("name").order("id"))).map(fromInstitutionRow)}
  async findInstitution(id:InstitutionId){const u=await this.user();const r=await this.one("findInstitution",this.client.from("institutions").select("*").eq("user_id",u).eq("id",id).maybeSingle());return r?fromInstitutionRow(r):null}
  async saveInstitution(v:Institution){const u=await this.user();const{error}=await this.client.from("institutions").upsert(toInstitutionInsert(v,u),{onConflict:"user_id,id"});if(error)throw mapSupabaseRepositoryError("saveInstitution",error)}
  async deleteInstitution(id:InstitutionId){const u=await this.user();const{error}=await this.client.from("institutions").delete().eq("user_id",u).eq("id",id);if(error)throw mapSupabaseRepositoryError("deleteInstitution",error)}
  async listSubjects(){const u=await this.user();return (await this.rows("listSubjects",this.client.from("subjects").select("*").eq("user_id",u).order("name").order("id"))).map(fromSubjectRow)}
  async findSubject(id:SubjectId){const u=await this.user();const r=await this.one("findSubject",this.client.from("subjects").select("*").eq("user_id",u).eq("id",id).maybeSingle());return r?fromSubjectRow(r):null}
  async saveSubject(v:Subject){const u=await this.user();const{error}=await this.client.from("subjects").upsert(toSubjectInsert(v,u),{onConflict:"user_id,id"});if(error)throw mapSupabaseRepositoryError("saveSubject",error)}
  async deleteSubject(id:SubjectId){const u=await this.user();const{error}=await this.client.from("subjects").delete().eq("user_id",u).eq("id",id);if(error)throw mapSupabaseRepositoryError("deleteSubject",error)}
  async listGroups(){const u=await this.user();return (await this.rows("listGroups",this.client.from("student_groups").select("*").eq("user_id",u).order("name").order("id"))).map(fromStudentGroupRow)}
  async findGroup(id:GroupId){const u=await this.user();const r=await this.one("findGroup",this.client.from("student_groups").select("*").eq("user_id",u).eq("id",id).maybeSingle());return r?fromStudentGroupRow(r):null}
  async saveGroup(v:StudentGroup){const u=await this.user();const{error}=await this.client.from("student_groups").upsert(toStudentGroupInsert(v,u),{onConflict:"user_id,id"});if(error)throw mapSupabaseRepositoryError("saveGroup",error)}
  async deleteGroup(id:GroupId){const u=await this.user();const{error}=await this.client.from("student_groups").delete().eq("user_id",u).eq("id",id);if(error)throw mapSupabaseRepositoryError("deleteGroup",error)}
  async listTimeSlots(){const u=await this.user();return (await this.rows("listTimeSlots",this.client.from("time_slots").select("*").eq("user_id",u).order("sort_order").order("id"))).map(fromTimeSlotRow)}
  async findTimeSlot(id:TimeSlotId){const u=await this.user();const r=await this.one("findTimeSlot",this.client.from("time_slots").select("*").eq("user_id",u).eq("id",id).maybeSingle());return r?fromTimeSlotRow(r):null}
  async saveTimeSlot(v:TimeSlot){const u=await this.user();const{error}=await this.client.from("time_slots").upsert(toTimeSlotInsert(v,u),{onConflict:"user_id,id"});if(error)throw mapSupabaseRepositoryError("saveTimeSlot",error)}
  async deleteTimeSlot(id:TimeSlotId){const u=await this.user();const{error}=await this.client.from("time_slots").delete().eq("user_id",u).eq("id",id);if(error)throw mapSupabaseRepositoryError("deleteTimeSlot",error)}
  async listBaseClasses(year?:AcademicYearId){const u=await this.user();let q=this.client.from("base_classes").select("*").eq("user_id",u);if(year)q=q.eq("academic_year_id",year);return (await this.rows("listBaseClasses",q.order("day_of_week").order("time_slot_id").order("id"))).map(fromBaseClassRow)}
  async findBaseClass(id:BaseClassId){const u=await this.user();const r=await this.one("findBaseClass",this.client.from("base_classes").select("*").eq("user_id",u).eq("id",id).maybeSingle());return r?fromBaseClassRow(r):null}
  async saveBaseClass(v:BaseClass){const u=await this.user();const{error}=await this.client.from("base_classes").upsert(toBaseClassInsert(v,u),{onConflict:"user_id,id"});if(error)throw mapSupabaseRepositoryError("saveBaseClass",error)}
  async deleteBaseClass(id:BaseClassId){const u=await this.user();const{error}=await this.client.from("base_classes").delete().eq("user_id",u).eq("id",id);if(error)throw mapSupabaseRepositoryError("deleteBaseClass",error)}
  async listWeeklyChanges(w?:WeekStart){const u=await this.user();let q=this.client.from("weekly_changes").select("*").eq("user_id",u);if(w)q=q.eq("week_start",w);return (await this.rows("listWeeklyChanges",q.order("week_start").order("created_at").order("id"))).map(fromWeeklyChangeRow)}
  async findWeeklyChange(id:WeeklyChangeId){const u=await this.user();const r=await this.one("findWeeklyChange",this.client.from("weekly_changes").select("*").eq("user_id",u).eq("id",id).maybeSingle());return r?fromWeeklyChangeRow(r):null}
  async deleteWeeklyChange(id:WeeklyChangeId){const u=await this.user();const{error}=await this.client.from("weekly_changes").delete().eq("user_id",u).eq("id",id);if(error)throw mapSupabaseRepositoryError("deleteWeeklyChange",error)}
  async deleteWeekChanges(w:WeekStart){await this.user();const{error}=await this.client.rpc("restore_week",{p_week_start:w});if(error)throw mapSupabaseRepositoryError("deleteWeekChanges",error)}
  async saveWeeklyChange(value:WeeklyChange){const u=await this.user();const{error}=await this.client.rpc("save_weekly_change",{p_change:jsonValue(toWeeklyChangeInsert(value,u))});if(error)throw mapSupabaseRepositoryError("saveWeeklyChange",error)}
  async reset(snapshot: ScheduleSnapshot) {
    const userId = await this.user();
    const { error } = await this.client.rpc("reset_schedule_snapshot", {
      p_snapshot: toSnapshotPayload(snapshot, userId),
    });
    if (error) throw mapSupabaseRepositoryError("reset", error);
  }
  async getCatalogs():Promise<CatalogSnapshot>{const[a,b,c,d,e,f]=await Promise.all([this.listAcademicYears(),this.listLocations(),this.listInstitutions(),this.listSubjects(),this.listGroups(),this.listTimeSlots()]);return{academicYears:a,locations:b,institutions:c,subjects:d,groups:e,timeSlots:f}}
  async getSnapshot():Promise<ScheduleSnapshot>{const[c,b,w]=await Promise.all([this.getCatalogs(),this.listBaseClasses(),this.listWeeklyChanges()]);return{...c,baseClasses:b,weeklyChanges:w}}
}
