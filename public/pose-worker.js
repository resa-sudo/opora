/* Pinned MediaPipe runtime is copied by npm run setup. No third-party requests. */
importScripts(new URL('vendor/vision_bundle.js', self.location.href).href);
let landmarker;
self.onmessage = async ({data}) => {
 const {id,kind,bitmap,time}=data;
 try {
  if(kind==='init'){
   const files=await Vision.FilesetResolver.forVisionTasks(new URL('vendor/wasm',self.location.href).href);
   landmarker=await Vision.PoseLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:new URL('models/pose_landmarker_lite.task',self.location.href).href,delegate:'CPU'},
    runningMode:'VIDEO', numPoses:2,
    minPoseDetectionConfidence:0.6,minPosePresenceConfidence:0.6,minTrackingConfidence:0.6,
    outputSegmentationMasks:false
   });
   self.postMessage({id,ready:true});
  }else if(kind==='frame'){
   if(!landmarker)throw new Error('Model not initialized');
   const result=landmarker.detectForVideo(bitmap,time);
   self.postMessage({id,poses:result.landmarks.map(p=>p.map(({x,y,z,visibility})=>({x,y,z,visibility})))});
  }
 }catch(error){self.postMessage({id,error:String(error.message||error)});}
 finally {bitmap?.close();}
};
