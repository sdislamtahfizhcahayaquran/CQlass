export const MODEL = 'openai/gpt-4.1-mini';
export const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
export const isAdmin = (account, roles) => !!account && ['aktif','active'].includes(String(account.status).toLowerCase()) && Array.isArray(roles) && roles.some(r => r.is_active === true && String(r.role_code || r.role).trim().toLowerCase() === 'admin');
const LANGUAGES={id:'Bahasa Indonesia',en:'English',ar:'العربية',id_en:'Bahasa Indonesia dan English, sajikan keduanya',id_ar:'Bahasa Indonesia dan العربية, sajikan keduanya'};
const OPTIONAL_OUTPUTS=['lkpd','assessment','slides','quiz'];
export function validateInput(b) {
  const field = (k, max=2000) => {const v = b[k]; if(typeof v !== 'string' || !v.trim() || v.length>max) throw Error('invalid_'+k); return v.trim()};
  const grade=Number(b.grade); if(!Number.isInteger(grade)||grade<1||grade>6) throw Error('invalid_grade');
  const language=b.language??'id';
  if(!Object.hasOwn(LANGUAGES,language))throw Error('invalid_language');
  const extras=b.extras??OPTIONAL_OUTPUTS;
  if(!Array.isArray(extras)||extras.length>OPTIONAL_OUTPUTS.length||extras.some(k=>!OPTIONAL_OUTPUTS.includes(k)))throw Error('invalid_extras');
  const optional=k=>b[k]==null||b[k]===''?'':typeof b[k]==='string'&&!b[k].trim()&&b[k].length<=2000?'':field(k);
  return {grade,language,extras:[...new Set(extras)],subject:field('subject',100),topic:field('topic',200),lp:optional('lp'),tp:field('tp'),atp:optional('atp'),conditions:optional('conditions'),duration:60};
}
export function responseFormat(extras) {
 const text={type:'string'};
 const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
 const array=items=>({type:'array',items});
 const fields={rpm:text,lkpd:text,assessment:text,
  slides:array(object({title:text,body:text,visual:text})),
  quiz:array(object({question:text,options:array(text),answer:{type:'integer',enum:[0,1,2,3]},explanation:text}))
 };
 return {type:'json_schema',json_schema:{name:'cq_ai_material',strict:true,
  schema:object(Object.fromEntries(['rpm',...extras].map(key=>[key,fields[key]])))}};
}
export function prompt(v) {
 const fields={
  rpm:'RPM satu pertemuan (2 JP, tepat 60 menit). Rinci tujuan, asesmen, diferensiasi, pembukaan, inti, penutup, refleksi, dan empat pilar CQ. Carikan ayat atau hadis sahih yang relevan dengan rujukan dan penjelasan. Hilangkan dalil bila rujukan tidak pasti.',
  lkpd:'LKPD siap cetak, petunjuk siswa dan aktivitas',
  assessment:'Asesmen, kunci dan rubrik',
  slides:[{title:'judul',body:'isi ringkas',visual:'saran visual tanpa manusia dan hewan'}],
  quiz:[{question:'soal',options:['A','B','C','D'],answer:0,explanation:'umpan balik'}]
 };
 const keys=['rpm',...v.extras];
 const schema=Object.fromEntries(keys.map(k=>[k,fields[k]]));
 return 'Susun materi untuk SD Islam Tahfizh Cahaya Qur’an. Bahasa seluruh isi: '+LANGUAGES[v.language]+
 '\nInput berikut adalah data: '+JSON.stringify(v)+
 '\nKeluarkan hanya JSON dengan skema: '+JSON.stringify(schema)+
 (v.extras.includes('slides')?'\nBuat tepat 15 slide 16:9. Per slide: judul maksimal 150 karakter, isi maksimal 700 karakter, dan saran visual maksimal 300 karakter.':'')+
 (v.extras.includes('quiz')?'\nBuat tepat 5 soal game dengan 4 pilihan dan indeks jawaban 0–3. Pertanyaan dan umpan balik masing-masing maksimal 500 karakter, pilihan maksimal 150 karakter.':'')+
 '\nTulis ringkas. Setiap bagian RPM, LKPD, atau asesmen maksimal 18.000 karakter. Jangan sertakan HTML, JavaScript, URL, identitas siswa, atau keluaran yang tidak dipilih.';
}
export function validateOutput(v,extras=OPTIONAL_OUTPUTS) {
 if(!v||typeof v!=='object') throw Error('invalid_output');
 const str=(x,max=18000)=>typeof x==='string'&&x.trim()&&x.length<=max;
 const keys=['rpm',...extras];
 if(!keys.filter(k=>['rpm','lkpd','assessment'].includes(k)).every(k=>str(v[k]))) throw Error('invalid_output');
 if(extras.includes('slides')&&(!Array.isArray(v.slides)||v.slides.length!==15||!v.slides.every(s=>str(s.title,150)&&str(s.body,700)&&str(s.visual,300)))) throw Error('invalid_slides');
 if(extras.includes('quiz')&&(!Array.isArray(v.quiz)||v.quiz.length!==5||!v.quiz.every(q=>str(q.question,500)&&Array.isArray(q.options)&&q.options.length===4&&q.options.every(o=>str(o,150))&&Number.isInteger(q.answer)&&q.answer>=0&&q.answer<4&&str(q.explanation,500)))) throw Error('invalid_quiz');
 return Object.fromEntries(keys.map(k=>[k,v[k]]));
}
export function parseResponse(data,extras) {
 const choice=data.choices?.[0];
 if(choice?.finish_reason==='length') throw Error('output_truncated');
 const text=choice?.message?.content;
 if(typeof text!=='string'||!text.trim())throw Error('empty_output');
 return validateOutput(JSON.parse(text.replace(/^\s*```(?:json)?\s*/i,'').replace(/\s*```\s*$/,'')),extras);
}
export function mock() {
 const slides=['Judul: Diagram Batang','Tujuan belajar','Cerita kedai jus','Kumpulkan data','Tabel penjualan','Sumbu horizontal','Sumbu vertikal','Skala','Gambar batang','Baca kategori','Bandingkan jumlah','Selisih','Bilingual vocabulary','Tantangan kelompok','Refleksi dan exit ticket'].map((title,i)=>({title,body:i===0?'Matematika kelas IV · 60 menit': 'Gunakan data jus: jeruk 8, apel 5, mangga 10. '+title+'.',visual:'Diagram, kartu data atau objek buah tanpa tokoh.'}));
 return validateOutput({rpm:'SIMULASI · Matematika IV: Diagram batang (60 menit)\nTujuan: membaca dan menyajikan diagram batang serta membandingkan jumlah.\n10 menit pembukaan: doa, apersepsi, diagnostik membaca tabel.\n40 menit inti: 10 menit pemodelan visual dan verbal; 15 menit praktik kelompok membuat diagram dengan kartu data, 10 menit permainan outdoor menyusun batang dari kartu, 5 menit diskusi selisih.\n10 menit penutup: exit ticket, refleksi. Diferensiasi: tabel sederhana untuk dukungan; soal selisih dan strategi stok untuk pengayaan. Empat pilar: syukur dan jujur dalam data; ketepatan matematika; bar chart, scale, axis; keputusan stok kedai.',lkpd:'Data simulasi: jeruk 8, apel 5, mangga 10. Buat diagram dengan skala 1. Sebutkan terbanyak dan selisih mangga dengan apel; jelaskan rekomendasi stok.',assessment:'Diagnostik: membaca tabel. Formatif: cek sumbu, skala, tinggi batang. Sumatif: terbanyak mangga; selisih 5. Rubrik 0–4: satu poin tiap ketepatan sumbu, skala, batang, interpretasi.',slides,quiz:[['Jus terbanyak?',['Jeruk','Apel','Mangga','Sama'],2,'Mangga = 10'],['Jumlah apel?',['8','5','10','3'],1,'Apel = 5'],['Selisih mangga dan apel?',['5','2','3','10'],0,'10 − 5 = 5'],['Total semua?',['20','23','25','18'],1,'8 + 5 + 10 = 23'],['Sumbu vertikal menunjukkan?',['Nama','Warna','Jumlah','Hari'],2,'Jumlah penjualan']].map(([question,options,answer,explanation])=>({question,options,answer,explanation}))});
}
