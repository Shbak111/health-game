// commons/webcam/hooks/useWebcam.js
import { useState, useRef, useEffect } from 'react';
import { createFastApiWebSocket } from '../../api/api';

export const useWebcam = (exerciseType) => {
  // 모든 state와 ref를 먼저 선언
  const [exerciseFrame, setExerciseFrame] = useState(null);
  const [accuracy, setAccuracy] = useState(0);
  const [repCount, setRepCount] = useState(0);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const wsRef = useRef(null);
  const frameIntervalRef = useRef(null);  // interval을 위한 ref 추가

  useEffect(() => {
    let ws = null;
    
    const setupWebSocket = async () => {
      // 웹캠 설정
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: true, 
          audio: false 
        });
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }

        // WebSocket 설정
        ws = createFastApiWebSocket();
        wsRef.current = ws;

        ws.onopen = () => {
          console.log("Exercise WebSocket Connected");
          if (exerciseType) {
            ws.send(JSON.stringify({ exerciseType }));
          }
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            setRepCount(prev => data.rep_count || prev);
            setAccuracy(prev => data.overall_accuracy || prev);
            if (data.image) {
              setExerciseFrame(`data:image/jpeg;base64,${data.image}`);
            }
          } catch (error) {
            console.error("Error parsing exercise data:", error);
          }
        };

        // 프레임 전송 설정
        const sendFrame = () => {
          if (ws?.readyState === WebSocket.OPEN && videoRef.current && canvasRef.current) {
            const ctx = canvasRef.current.getContext("2d");
            canvasRef.current.width = videoRef.current.videoWidth;
            canvasRef.current.height = videoRef.current.videoHeight;
            ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
            const dataUrl = canvasRef.current.toDataURL("image/jpeg");
            const base64Image = dataUrl.split(",")[1];
            ws.send(JSON.stringify({ frame: base64Image }));
          }
        };

        frameIntervalRef.current = setInterval(sendFrame, 66);

      } catch (error) {
        console.error("Error setting up webcam:", error);
      }
    };

    setupWebSocket();

    // Cleanup function
    return () => {
      if (frameIntervalRef.current) {
        clearInterval(frameIntervalRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (videoRef.current?.srcObject) {
        videoRef.current.srcObject.getTracks().forEach(track => track.stop());
      }
    };
  }, [exerciseType]);

  return {
    exerciseFrame,
    accuracy,
    repCount,
    videoRef,
    canvasRef,
    wsRef
  };
};

export default useWebcam;