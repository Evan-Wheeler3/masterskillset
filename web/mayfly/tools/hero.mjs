import {NodeIO} from '@gltf-transform/core';import {prune,dedup,resample} from '@gltf-transform/functions';
const io=new NodeIO();const keep=['Idle','Walking_A','Running_A','Interact','Cheer','PickUp','Sit_Floor_Idle','Sit_Chair_Idle','2H_Melee_Idle','Throw','Use_Item','Lie_Idle','1H_Ranged_Aiming','Walking_Backwards','1H_Melee_Attack_Chop','2H_Ranged_Aiming','Unarmed_Idle','Block','Blocking'];
const d=await io.read('../ch/Rogue.glb');const r=d.getRoot();
for(const a of r.listAnimations())if(!keep.includes(a.getName()))a.dispose();
for(const n of r.listNodes())if(n.getMesh()&&!n.getSkin())n.dispose();
await d.transform(resample(),dedup(),prune());await io.write('/home/user/masterskillset/web/mayfly/assets/hero.glb',d);
