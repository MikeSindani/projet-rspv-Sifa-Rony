import { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import * as SecureStore from 'expo-secure-store'
import { StatusBar } from 'expo-status-bar'
import { createAuthClient } from 'better-auth/react'
import { expoClient } from '@better-auth/expo/client'

type Guest = { id:string; name:string; seats?:Array<{stageId:string;label:string}>; attendances?:Array<{stageId:string;scannedAt:string}>; table?:string|null; response?:{status:string}|null; checkIn?:{scannedAt:string}|null; group:{label:string;number:string;table?:string|null} }
type EventData = { id:string; name:string; program?:Array<{id:string;title:string;date:string;requiresQr?:boolean}>; groups:Array<{id:string;label:string;number:string;people:Guest[]}> }
type AuthClient = ReturnType<typeof createAuthClient>
const SERVER_KEY='gather_mobile_server'
const bg='#f3f6f2'; const green='#214738'; const muted='#728078'

export default function App(){
  const [server,setServer]=useState('');const [authClient,setAuthClient]=useState<AuthClient|null>(null)
  const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [user,setUser]=useState<{name:string;email:string}|null>(null)
  const [events,setEvents]=useState<EventData[]>([]);const[screen,setScreen]=useState<'connect'|'login'|'home'|'scan'>('connect')
  const [cameraPermission,requestCameraPermission]=useCameraPermissions();const [busy,setBusy]=useState(false);const [error,setError]=useState('');const scanned=useRef(false)
  const [stageId,setStageId]=useState('');const [scanReady,setScanReady]=useState(false)
  const [scanResult,setScanResult]=useState<{ok:boolean;title:string;detail:string}|null>(null)
  useEffect(()=>{void SecureStore.getItemAsync(SERVER_KEY).then(async(value)=>{if(value){setServer(value);const client=makeAuth(value);setAuthClient(client);setScreen('login');try{const current=await client.getSession();if(current.data?.user){setUser({name:current.data.user.name,email:current.data.user.email});setScreen('home')}}catch{}}})},[])
  function makeAuth(base:string){return createAuthClient({baseURL:base,plugins:[expoClient({storage:SecureStore,cookiePrefix:'gather'})],fetchOptions:{credentials:'include'}})}
  async function configureFromQr(raw:string){try{const data=JSON.parse(raw);if(data.type!=='gather-connect'||typeof data.baseUrl!=='string')throw new Error('QR Gather invalide');const base=data.baseUrl.replace(/\/$/,'');await SecureStore.setItemAsync(SERVER_KEY,base);setServer(base);setAuthClient(makeAuth(base));setScreen('login');setError('')}catch(e){setError(e instanceof Error?e.message:'QR de connexion invalide')}}
  async function signIn(){if(!authClient)return;setBusy(true);setError('');try{const result=await authClient.signIn.email({email,password});if(result.error)throw new Error(result.error.message);const session=await authClient.getSession();if(!session.data?.user)throw new Error('La session n’a pas pu être créée');setUser({name:session.data.user.name,email:session.data.user.email});await loadEvents();setScreen('home');setPassword('')}catch(e){setError(e instanceof Error?e.message:'Connexion impossible')}finally{setBusy(false)}}
  async function api(path:string,init?:RequestInit){if(!authClient)throw new Error('Connectez-vous d’abord');const cookie=await (authClient as any).getCookie?.();const response=await fetch(`${server}${path}`,{...init,headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...init?.headers}});const data=await response.json();if(!response.ok)throw new Error(data.error??data.message??'Erreur serveur');return data}
  async function loadEvents(){const data=await api('/api/admin/events');setEvents(data.events??[])}
  useEffect(()=>{if(screen==='home'&&authClient)void loadEvents().catch(e=>setError(e.message))},[screen,authClient])
  async function checkIn(raw:string){
    if(scanned.current)return
    scanned.current=true;setBusy(true);setError('')
    try{
      const token=raw.match(/[a-f0-9]{64}/i)?.[0]
      if(!token)throw new Error('Ce QR ne correspond pas à une invitation Gather')
      const result=await api('/api/admin/checkin',{method:'POST',body:JSON.stringify({token,stageId})})
      setScanResult({ok:true,title:'Bienvenue · Entrée confirmée',detail:[result.name,result.group,result.stage,result.table].filter(Boolean).join(' · ')})
      void loadEvents().catch(()=>{})
    }catch(e){setScanResult({ok:false,title:'Scan impossible',detail:e instanceof Error?e.message:'Scan impossible'})}
    finally{setBusy(false)}
  }
  function closeScanResult(){setScanResult(null);scanned.current=false}

  async function openScanner(){if(!cameraPermission?.granted){const result=await requestCameraPermission();if(!result.granted){setError('Autorisez l’accès caméra pour scanner les QR codes.');return}}setError('');setScanReady(false);setStageId('');setScreen('scan')}
  async function logout(){try{await authClient?.signOut()}finally{setUser(null);setEvents([]);setScreen('login')}}
  const guests=useMemo(()=>events.flatMap(e=>e.groups.flatMap(g=>g.people.map(p=>({...p,group:g,eventName:e.name})))),[events])
  const arrived=guests.filter(g=>g.checkIn);const confirmed=guests.filter(g=>g.response?.status==='accepted')
  const Button=({label,onPress,secondary=false}:{label:string;onPress:()=>void;secondary?:boolean})=><Pressable onPress={onPress} style={[styles.button,secondary&&styles.secondary]}><Text style={[styles.buttonText,secondary&&styles.secondaryText]}>{label}</Text></Pressable>
  return <SafeAreaView style={styles.safe}><StatusBar style="dark"/><KeyboardAvoidingView style={styles.flex} behavior={Platform.OS==='ios'?'padding':undefined}>
    {screen==='connect'&&<View style={styles.center}><Brand/><Text style={styles.title}>Connecter Gather</Text><Text style={styles.muted}>Depuis les paramètres de votre espace organisateur, générez le QR de connexion et scannez-le ici.</Text>{cameraPermission?.granted?<CameraView style={styles.connectCamera} facing="back" barcodeScannerSettings={{barcodeTypes:['qr']}} onBarcodeScanned={({data})=>void configureFromQr(data)}/>:<Button label="Autoriser la caméra" onPress={()=>void requestCameraPermission()}/ >}{error? <Text style={styles.error}>{error}</Text>:null}<Text style={styles.small}>Vous pouvez aussi ouvrir l’administration sur l’adresse IP du Wi-Fi local avant de générer le QR.</Text></View>}
    {screen==='login'&&<View style={styles.center}><Brand/><Text style={styles.title}>Connexion organisateur</Text><Text style={styles.muted}>Serveur : {server}</Text><TextInput style={styles.input} autoCapitalize="none" keyboardType="email-address" placeholder="Adresse e-mail" value={email} onChangeText={setEmail}/><TextInput style={styles.input} secureTextEntry placeholder="Mot de passe" value={password} onChangeText={setPassword}/>{error?<Text style={styles.error}>{error}</Text>:null}<Button label={busy?'Connexion…':'Se connecter'} onPress={()=>void signIn()}/><Button label="Changer de serveur (scanner un autre QR)" secondary onPress={()=>setScreen('connect')}/></View>}
    {screen==='home'&&<ScrollView contentContainerStyle={styles.content}><View style={styles.header}><View><Brand compact/><Text style={styles.greeting}>Bonjour, {user?.name}</Text><Text style={styles.muted}>Accueil des invités</Text></View><Pressable onPress={()=>void logout()}><Text style={styles.link}>Déconnexion</Text></Pressable></View><View style={styles.statRow}><Stat label="Invités" value={guests.length}/><Stat label="Confirmés" value={confirmed.length}/><Stat label="Arrivés" value={arrived.length}/></View><Button label="Scanner un QR d’entrée" onPress={()=>void openScanner()}/>{error?<Text style={styles.error}>{error}</Text>:null}<Text style={styles.sectionTitle}>Historique des scans</Text>
      {events.flatMap(event=>event.groups.flatMap(group=>group.people.flatMap(person=>(person.attendances??[]).map(a=>({
        id:person.id+':'+a.stageId,name:person.name,date:a.scannedAt,
        stage:event.program?.find(stage=>stage.id===a.stageId)?.title??'Cérémonie',
        seat:person.seats?.find(seat=>seat.stageId===a.stageId)?.label
      }))))).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).map(item=>
        <View key={item.id} style={styles.guest}><View style={styles.flex}>
          <Text style={styles.guestName}>{item.name}</Text><Text style={styles.small}>{item.stage}{item.seat?' · '+item.seat:''} · {new Date(item.date).toLocaleString('fr-FR')}</Text>
        </View></View>)}
      <Text style={styles.sectionTitle}>Personnes arrivées</Text>{arrived.length===0?<Text style={styles.muted}>Aucune arrivée enregistrée pour le moment.</Text>:arrived.map(g=><GuestRow key={g.id} guest={g} arrived/>)}<Text style={styles.sectionTitle}>Invités confirmés</Text>{confirmed.filter(g=>!g.checkIn).map(g=><GuestRow key={g.id} guest={g}/>)}<Button label="Actualiser" secondary onPress={()=>void loadEvents().catch(e=>setError(e.message))}/></ScrollView>}
    {screen==='scan'&&<View style={styles.scanRoot}><View style={styles.header}><Pressable onPress={()=>setScreen('home')}><Text style={styles.link}>‹ Retour</Text></Pressable><Text style={styles.sectionTitle}>Scanner l’entrée</Text></View>
      {!scanReady?<ScrollView><Text style={styles.muted}>Choisissez la cérémonie avant de scanner.</Text>
        {events.every(event=>!(event.program??[]).some(stage=>stage.requiresQr))&&<Text style={styles.muted}>Aucune cérémonie avec contrôle QR activé.</Text>}
        {events.flatMap(event=>(event.program??[]).filter(stage=>stage.requiresQr).map(stage=><Pressable key={stage.id} onPress={()=>{setStageId(stage.id);setScanReady(true)}} style={styles.button}><Text style={styles.buttonText}>{event.name} · {stage.title} · {stage.date}</Text></Pressable>))}
      </ScrollView>:<>{!scanResult&&<CameraView style={styles.camera} facing="back" barcodeScannerSettings={{barcodeTypes:['qr']}} onBarcodeScanned={({data})=>void checkIn(data)}/>}
        <Text style={styles.muted}>Placez le QR individuel dans le cadre.</Text>
        <Pressable onPress={()=>setScanReady(false)}><Text style={styles.link}>Changer de cérémonie</Text></Pressable></>}
      {busy&&<ActivityIndicator color={green}/ >}{error?<Text style={styles.error}>{error}</Text>:null}</View>}
    <Modal visible={Boolean(scanResult)} transparent animationType="fade" onRequestClose={closeScanResult}>
      <View style={styles.modalBackdrop}><View style={styles.modalCard}>
        <Text style={styles.sectionTitle}>{scanResult?.title}</Text>
        <Text style={styles.muted}>{scanResult?.detail}</Text>
        <Button label="Fermer" onPress={closeScanResult}/>
      </View></View>
    </Modal>
  </KeyboardAvoidingView></SafeAreaView>
}

function Brand({compact=false}:{compact?:boolean}){return <View style={styles.brand}><View style={styles.brandIcon}><Text style={styles.brandHeart}>♥</Text></View><View><Text style={styles.brandName}>Gather</Text><Text style={styles.brandSub}>{compact?'Check-in mobile':'Invitation workspace'}</Text></View></View>}
function Stat({label,value}:{label:string;value:number}){return <View style={styles.stat}><Text style={styles.statValue}>{value}</Text><Text style={styles.small}>{label}</Text></View>}
function GuestRow({guest,arrived=false}:{guest:Guest&{eventName?:string};arrived?:boolean}){return <View style={styles.guest}><View style={[styles.avatar,arrived&&styles.avatarArrived]}><Text style={styles.avatarText}>{guest.name.slice(0,1).toUpperCase()}</Text></View><View style={styles.flex}><Text style={styles.guestName}>{guest.name}</Text><Text style={styles.small}>{guest.group.label} · {guest.group.number}{guest.table?` · Table ${guest.table}`:''}</Text></View><Text style={arrived?styles.arrivedLabel:styles.confirmedLabel}>{arrived?'Arrivé':'Confirmé'}</Text></View>}

const styles=StyleSheet.create({safe:{flex:1,backgroundColor:bg},flex:{flex:1},center:{flex:1,justifyContent:'center',padding:24,gap:14},content:{padding:20,paddingBottom:40,gap:14},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:8},brand:{flexDirection:'row',alignItems:'center',gap:10,marginBottom:20},brandIcon:{width:42,height:42,borderRadius:14,backgroundColor:green,alignItems:'center',justifyContent:'center'},brandHeart:{color:'#fff',fontSize:20},brandName:{fontSize:18,fontWeight:'800',color:'#21342a'},brandSub:{fontSize:11,color:muted,marginTop:2},title:{fontSize:28,fontWeight:'800',color:'#203229'},greeting:{fontSize:22,fontWeight:'800',color:'#203229',marginTop:5},muted:{fontSize:14,color:muted,lineHeight:21},small:{fontSize:11,color:muted,lineHeight:16},input:{width:'100%',borderWidth:1,borderColor:'#dfe6df',borderRadius:14,backgroundColor:'#fff',paddingHorizontal:15,paddingVertical:13,fontSize:15},button:{minHeight:48,backgroundColor:green,borderRadius:14,paddingHorizontal:16,paddingVertical:13,alignItems:'center',justifyContent:'center'},buttonText:{color:'#fff',fontWeight:'700',fontSize:14},secondary:{backgroundColor:'#fff',borderWidth:1,borderColor:'#dfe6df'},secondaryText:{color:green},error:{color:'#a73737',backgroundColor:'#fff0ef',borderRadius:12,padding:12,fontSize:13},success:{color:'#1d6542',backgroundColor:'#e7f5ea',borderRadius:12,padding:12,fontSize:13,fontWeight:'600'},link:{color:green,fontWeight:'700',fontSize:13},statRow:{flexDirection:'row',gap:9},stat:{flex:1,borderRadius:16,backgroundColor:'#fff',padding:15,borderWidth:1,borderColor:'#e5ebe4'},statValue:{fontSize:25,fontWeight:'800',color:green},sectionTitle:{fontSize:17,fontWeight:'800',color:'#203229',marginTop:8},guest:{flexDirection:'row',alignItems:'center',gap:10,borderRadius:14,backgroundColor:'#fff',padding:12,borderWidth:1,borderColor:'#e7ece7'},avatar:{width:38,height:38,borderRadius:13,backgroundColor:'#eaf0e9',alignItems:'center',justifyContent:'center'},avatarArrived:{backgroundColor:'#d9efde'},avatarText:{fontWeight:'800',color:green},guestName:{fontWeight:'700',fontSize:14,color:'#26382e'},arrivedLabel:{fontSize:10,color:'#237345',fontWeight:'800'},confirmedLabel:{fontSize:10,color:'#66776c',fontWeight:'700'},connectCamera:{width:'100%',height:260,borderRadius:20,overflow:'hidden'},camera:{flex:1,minHeight:380,borderRadius:24,overflow:'hidden',marginVertical:14},modalBackdrop:{flex:1,backgroundColor:'rgba(0,0,0,0.45)',justifyContent:'center',padding:24},modalCard:{backgroundColor:'#fff',borderRadius:20,padding:20,gap:14},scanRoot:{flex:1,padding:18,gap:12}})
