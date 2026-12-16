import { officePractices } from '../office-practice.mjs?v=waist';

/** Ink-map geometry in logical 1024×576 space (art may be 768/640 decode). */
export const winterRoutes = [
  {
    id:'shoulder', color:'#547660',
    points:[[418,405],[390,350],[360,310],[340,270],[400,220],[480,190],[540,170],[580,168]],
    places:[
      {name:'松肩起点', nameEn:'Shoulders', art:'60 秒舒展', artEn:'60-sec stretch', label:[500,470], at:0},
      {name:'肩背舒展', nameEn:'Loosen', art:'站姿跟练', artEn:'Standing', label:[500,95], at:7}
    ]
  },
  {
    id:'legs', color:'#a46543',
    points:[[740,422],[700,380],[650,340],[600,300],[620,240],[680,200],[720,170],[780,200]],
    places:[
      {name:'腿部起点', nameEn:'Legs', art:'工间起步', artEn:'Desk break', label:[860,490], at:0},
      {name:'轻提脚跟', nameEn:'Heel lifts', art:'久坐站起', artEn:'Stand up', label:[740,280], at:4},
      {name:'下肢舒缓', nameEn:'Ease', art:'站立跟练', artEn:'Standing', label:[840,150], at:7}
    ]
  },
  {
    id:'waist', color:'#597d88',
    points:[[153,373],[180,340],[220,310],[260,290],[300,270],[280,220],[220,160],[180,100]],
    places:[
      {name:'腰背起点', nameEn:'Back trail', art:'一椅松风', artEn:'Soft Wind', label:[70,450], at:0},
      {name:'腰部三式', nameEn:'Seated back trio', art:'坐姿课程', artEn:'Seated', label:[95,55], at:7}
    ]
  },
  {
    id:'eyes', color:'#92704f',
    points:[[324,281],[380,250],[450,220],[520,180],[580,150],[640,130],[700,120]],
    places:[
      {name:'护眼起点', nameEn:'Eye care', art:'远眺', artEn:'Far gaze', label:[250,230], at:0},
      {name:'缓步移重', nameEn:'Shift', art:'平衡练习', artEn:'Balance', label:[760,70], at:6, action:'taiji'}
    ]
  }
].map(route => ({...route, practice:officePractices.find(practice => practice.id === route.id)}));

export const winterFootprints = winterRoutes.flatMap(route => route.points.map(([x,y], index) => ({
  x, y, index, route,
  place:route.places.findLast(place => place.at <= index)
})));

export const practicesPerFootprint = 3;

/**
 * Course nodes use official Liu Kanshan practice cards (workbuddy/cards).
 * Positions sit on the cleaned path stops (former doodle spots).
 */
export const courseTrail = [
  {
    id:'micro', title:'60 秒舒展', titleEn:'60-sec stretch', detail:'工间快练', detailEn:'Desk micro-break', action:'micro',
    card:'assets/workbuddy/cards/map-one.webp', x:430, y:420
  },
  {
    id:'seated', title:'一椅松风', titleEn:'One-Chair Soft Wind', detail:'坐姿课程', detailEn:'Seated course', action:'seated',
    card:'assets/workbuddy/cards/map-two.webp', x:300, y:295
  },
  {
    id:'standing-basic', title:'易筋经三势', titleEn:'Yijinjing 3', detail:'站姿基础', detailEn:'Standing basics', action:'standing-basic',
    card:'assets/workbuddy/cards/map-three.webp', x:560, y:175
  },
  {
    id:'standing-full', title:'易筋经十二势', titleEn:'Yijinjing 12', detail:'完整站姿', detailEn:'Full standing set', action:'standing-full',
    card:'assets/workbuddy/cards/map-master.webp', x:175, y:360
  },
  {
    id:'next', title:'下一程 v2.0', titleEn:'Next path v2.0', detail:'敬请期待', detailEn:'Coming soon', action:'locked',
    locked:true, card:'assets/workbuddy/cards/map-one.webp', x:680, y:145
  }
];
