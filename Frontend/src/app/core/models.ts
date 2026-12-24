export type Role = 'doctor'|'patient'|'admin';
export type Availability = 'Notebook model'| 'Simulated assessment'|'Research only'|'Descriptive only';
export type ReviewStatus = 'Draft'|'Reviewed'|'Published';
export type AppointmentStatus = 'Pending'|'Confirmed'|'Completed'|'Cancelled';
export type FieldKind = 'number'|'select'|'boolean';
export interface User { id:string; name:string; email:string; role:Role; active:boolean; refId:string; registered:string; }
export interface Doctor { id:string; firstName:string; lastName:string; specialty:string; email:string; phone:string; professionalId:string; active:boolean; }
export interface Patient { id:string; firstName:string; lastName:string; dob:string; sex:string; email:string; phone:string; address:string; city:string; postalCode:string; country:string; emergencyName:string; emergencyPhone:string; bloodGroup:string; medicalHistory:string; conditions:string; allergies:string; medications:string; familyHistory:string; smoking:string; observations:string; doctorId:string; registered:string; active:boolean; }
export interface Appointment {

  id: string;

  patientId: string;

  patientName?: string;

  doctorId: string;

  specialty: string;

  date: string;

  time: string;

  reason: string;

  status: AppointmentStatus;
}
export interface AssessmentField {key:string;label:string;kind:FieldKind;group:string;unit?:string;options?:string[];sample:string|number;min?:number;max?:number;optional?:boolean;}
export interface AssessmentSchema {dataset?:string;id:string;name:string;category:string;datasets:string[];representative:string;description:string;availability:Availability;task:'binary'|'multiclass'|'descriptive';fields:AssessmentField[];classes:string[];model:string;note:string;}
export interface Contribution {label:string;value:string|number;amount:number;}
export interface Assessment {dataset?:string;actualInference?:boolean;artifact?:string;modelVersion?:string;xgboostScore?:number;annScore?:number;annWeight?:number;baseModel?:string;researchOnly?:boolean;id:string;patientId:string;doctorId:string;schemaId:string;date:string;values:Record<string,string|number>;score:number;threshold:number;predictedClass:string;classScores:{label:string;value:number}[];contributions:Contribution[];model:string;status:ReviewStatus;notes:string;conclusion:string;recommendations:string;}
export interface Notice {id:string;userId:string;message:string;date:string;read:boolean;}
export interface Distribution {type:string;labels:string[];values:number[];}
export interface DatasetField {name:string;type:string;role:string;missing:number;unique:number;min:string|number|null;max:string|number|null;median:string|number|null;mean:string|number|null;q1:string|number|null;q3:string|number|null;distribution:Distribution;}
export interface DatasetInfo {id:string;family:string;name:string;file:string;target:string;status:string;note:string;rows:number;columns:number;features:number;missing:number;duplicates:number;classes:{name:string;count:number}[];fields:DatasetField[];correlation:{labels:string[];values:(number|null)[][]};}
export interface BenchmarkMetric {Dataset:string;Model:string;Accuracy:number;Precision:number;Recall:number;F1:number;AUC:number;AUPRC:number;}
export interface HistoricalMetric extends BenchmarkMetric {'ANN weight':number;'Balanced accuracy':number;TN:number;FP:number;FN:number;TP:number;}
export interface RobustMetric {Dataset:string;Model:string;'Accuracy mean':number;'Accuracy std':number;'Precision mean':number;'Recall mean':number;'F1 mean':number;'F1 std':number;'AUC mean':number;'AUPRC mean':number;}
export interface ResearchCurve {roc:number[][];pr:number[][];}
