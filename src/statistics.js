import { CATEGORIES, upcoming, zagrebNow, participantKey } from './domain.js';
export function completedOrdinals(rows) {
  const counts=new Map(),ordinals=new Map();
  for(const row of [...rows].sort((a,b)=>a.day.localeCompare(b.day)||a.hour-b.hour||a.booking_id-b.booking_id)){
    const key=participantKey(row.name,row.category);
    const n=(counts.get(key)||0)+1;
    counts.set(key,n);ordinals.set(row.booking_id,n);
  }
  return ordinals;
}
export function buildStatistics(rows,now=zagrebNow()) {
  const categoryCounts=()=>Object.fromEntries(Object.keys(CATEGORIES).map(key=>[key,{booked:0,completed:0}]));
  const days=new Map(),seenSlots=new Set(),slotBookings=new Map();
  const completed=rows.filter(r=>r.booking_id!==null&&r.total!==null);
  const ordinals=completedOrdinals(completed),freePerformances=[];
  for(const row of rows){
    if(!days.has(row.day))days.set(row.day,{day:row.day,openSlots:0,closedSlots:0,capacity:0,bookedOpen:0,booked:0,completed:0,freeCompleted:0,womenBookings:0,womenCompleted:0,futureCapacity:0,futureBooked:0,availableSlots:0,categories:categoryCounts()});
    const day=days.get(row.day);
    if(!seenSlots.has(row.slot_id)){
      seenSlots.add(row.slot_id);
      if(row.closed)day.closedSlots++;else{day.openSlots++;day.capacity+=4;if(upcoming(row.day,row.hour,now)){day.futureCapacity+=4;day.availableSlots++;}}
    }
    if(row.booking_id===null)continue;
    slotBookings.set(row.slot_id,(slotBookings.get(row.slot_id)||0)+1);
    day.booked++;
    if(day.categories[row.category])day.categories[row.category].booked++;
    if(!row.closed&&upcoming(row.day,row.hour,now))day.futureBooked++;
    if(row.category==='women')day.womenBookings++;
    if(!row.closed)day.bookedOpen++;
    if(row.total!==null){
      day.completed++;
      if(day.categories[row.category])day.categories[row.category].completed++;
      if(row.category==='women')day.womenCompleted++;
      const ordinal=ordinals.get(row.booking_id);
      if(ordinal%5===0){
        day.freeCompleted++;
        freePerformances.push({booking_id:row.booking_id,name:row.name,club:row.club,day:row.day,hour:row.hour,lane:row.lane,ordinal,total:row.total});
      }
    }
  }
  const checkedSlots=new Set();
  for(const row of rows){
    if(checkedSlots.has(row.slot_id))continue;
    checkedSlots.add(row.slot_id);
    if(!row.closed&&upcoming(row.day,row.hour,now)&&(slotBookings.get(row.slot_id)||0)>=4)days.get(row.day).availableSlots--;
  }
  const finish=d=>({...d,availablePlaces:d.futureCapacity-d.futureBooked,occupancy:d.capacity?Math.round(d.bookedOpen/d.capacity*1000)/10:0,awaitingResults:d.booked-d.completed,chargeableCompleted:d.completed-d.freeCompleted,bookedClosed:d.booked-d.bookedOpen});
  const daily=[...days.values()].sort((a,b)=>a.day.localeCompare(b.day)).map(finish);
  const totals={openSlots:0,closedSlots:0,capacity:0,bookedOpen:0,booked:0,completed:0,freeCompleted:0,womenBookings:0,womenCompleted:0,futureCapacity:0,futureBooked:0,availableSlots:0,categories:categoryCounts()};
  for(const day of daily){for(const key of Object.keys(totals))if(key!=='categories')totals[key]+=day[key];for(const key of Object.keys(CATEGORIES)){totals.categories[key].booked+=day.categories[key].booked;totals.categories[key].completed+=day.categories[key].completed;}}
  freePerformances.sort((a,b)=>a.day.localeCompare(b.day)||a.hour-b.hour||a.booking_id-b.booking_id);
  return {totals:finish(totals),daily,freePerformances};
}
