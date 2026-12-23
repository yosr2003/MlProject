import {Component,Input,AfterViewInit,OnChanges,OnDestroy,ViewChild,ElementRef} from '@angular/core';
import {CommonModule} from '@angular/common';
import {LucideAngularModule} from 'lucide-angular';
import {Chart,registerables,ChartConfiguration,ChartType,ChartDataset} from 'chart.js';
Chart.register(...registerables);
export const PALETTE=['#2563eb','#0d9488','#8b5cf6','#f59e0b','#e87999','#38bdf8','#64748b'];
@Component({selector:'vs-brand',standalone:true,imports:[LucideAngularModule],template:`<div class="brand"><span class="brand-logo"><lucide-icon name="heart-pulse" [size]="24"/></span><span>Vital<span class="brand-accent">Sense</span><small>Clinical workspace</small></span></div>`})
export class BrandComponent{}
@Component({selector:'vs-status',standalone:true,template:`<span class="status" [class.green]="['Active','Confirmed','Completed','Published','Reviewed','Available','Evaluated'].includes(value)" [class.amber]="['Pending','Draft','Pending review','Research only','Simulation only','Near threshold'].includes(value)" [class.red]="['Archived','Cancelled','Inactive','Unavailable'].includes(value)"><span class="status-dot"></span>{{value}}</span>`})
export class StatusComponent{@Input() value='';}
@Component({selector:'vs-avatar',standalone:true,template:`<span class="avatar" [class.large]="large" [style.background]="color" aria-hidden="true">{{initials}}</span>`})
export class AvatarComponent{@Input() name='';@Input() large=false;get initials(){return this.name.replace(/^Dr\. /,'').split(/\s+/).slice(0,2).map(n=>n[0]?.toUpperCase()).join('');}get color(){return ['#d9e9ff','#dcefe9','#ede5fa','#fcead7','#ffe4e9'][this.name.length%5];}}
@Component({selector:'vs-kpi',standalone:true,imports:[LucideAngularModule],template:`<article class="kpi-card"><div class="kpi-top"><span>{{label}}</span><span class="kpi-icon" [style.background]="tint"><lucide-icon [name]="icon" [size]="19"/></span></div><strong>{{value}}</strong>@if(hint){<small>{{hint}}</small>}</article>`})
export class KpiComponent{@Input() label='';@Input() value:string|number|null='';@Input() hint='';@Input() icon='activity';@Input() tint='#eaf2ff';}
@Component({selector:'vs-empty',standalone:true,imports:[LucideAngularModule],template:`<div class="empty-state"><div class="empty-icon"><lucide-icon [name]="icon" [size]="30"/></div><h3>{{title}}</h3><p>{{message}}</p><ng-content/></div>`})
export class EmptyComponent{@Input() title='Nothing to display';@Input() message='Try another filter or add a new record.';@Input() icon='inbox';}
export interface ChartSeries {label:string;values:number[];color?:string;}
@Component({selector:'vs-chart',standalone:true,imports:[CommonModule],template:`<div class="chart-wrap" [style.height.px]="height"><canvas #canvas role="img" [attr.aria-label]="ariaLabel"></canvas></div>`})
export class ChartComponent implements AfterViewInit,OnChanges,OnDestroy{
 @Input() type:'bar'|'line'|'doughnut'='bar';@Input() labels:string[]=[];@Input() series:ChartSeries[]=[];@Input() height=235;@Input() horizontal=false;@Input() stacked=false;@Input() max?:number;@Input() ariaLabel='Data visualization';
 @ViewChild('canvas') canvas?:ElementRef<HTMLCanvasElement>;private chart?:Chart;
 ngAfterViewInit(){this.render();}
 ngOnChanges(){if(this.canvas)this.render();}
 ngOnDestroy(){this.chart?.destroy();}
 private render(){if(!this.canvas)return;this.chart?.destroy();const doughnut=this.type==='doughnut';
 const datasets=this.series.map((s,i)=>({label:s.label,data:s.values,backgroundColor:doughnut?PALETTE:s.color||PALETTE[i%PALETTE.length],borderColor:s.color||PALETTE[i%PALETTE.length],borderWidth:doughnut?2:this.type==='line'?2:0,borderRadius:this.type==='bar'?6:0,tension:0.35,pointRadius:3,fill:false,barPercentage:.72,categoryPercentage:.82}));
 const config:ChartConfiguration={type:this.type,data:{labels:this.labels,datasets:datasets as ChartDataset[]},options:{responsive:true,maintainAspectRatio:false,animation:false,indexAxis:this.horizontal?'y':'x',color:'#64748b',font:{family:'Inter, sans-serif'},plugins:{legend:{display:doughnut||this.series.length>1,position:doughnut?'bottom':'top',labels:{usePointStyle:true,boxWidth:8,font:{size:11}}},tooltip:{padding:11,backgroundColor:'#16304d',titleFont:{size:12},bodyFont:{size:12}}},scales:doughnut?{}:{x:{stacked:this.stacked,grid:{color:'#edf1f6',display:this.horizontal},ticks:{font:{size:10},maxRotation:0},...(this.horizontal?{beginAtZero:true,max:this.max}:{})},y:{stacked:this.stacked,grid:{color:'#edf1f6',display:!this.horizontal},ticks:{font:{size:10}},...(!this.horizontal?{beginAtZero:true,max:this.max}:{})}},...(doughnut?{cutout:'69%'}:{})}};
 this.chart=new Chart(this.canvas.nativeElement,config);
 }
}
export const UI=[CommonModule,LucideAngularModule,BrandComponent,StatusComponent,AvatarComponent,KpiComponent,EmptyComponent,ChartComponent] as const;
