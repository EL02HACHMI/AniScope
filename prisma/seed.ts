import {hash} from 'bcryptjs';
import {db} from '../server/db.js';
if(process.env.NODE_ENV==='production'||process.env.ALLOW_DEV_FIXTURES!=='true')throw new Error('Development only: set ALLOW_DEV_FIXTURES=true. Never seed a production database.');
try{const user=await db.user.upsert({where:{email:'fixture@example.invalid'},create:{email:'fixture@example.invalid',name:'FIXTURE DE TEST (personne fictive)',passwordHash:await hash('development-fixture-only',12)},update:{}});await db.userPreferences.upsert({where:{userId:user.id},create:{userId:user.id,genres:['Adventure']},update:{}});console.log('Development fixture account created; no fabricated anime, ratings or reviews were inserted.');}finally{await db.$disconnect();}
