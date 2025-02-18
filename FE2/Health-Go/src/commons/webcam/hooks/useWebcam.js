import { useState, useRef, useEffect } from 'react';
import { createFastApiWebSocket } from '../../api/api';

export const useWebcam = (exerciseType) => {
  const [exerciseFrame, setExerciseFrame] = useState(null);
  const [accuracy, setAccuracy] = useState(0);
  const [repCount, setRepCount] = useState(0);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const wsRef = useRef(null);
  const frameIntervalRef = useRef(null);

  useEffect(() => {
    let ws = null;

    const setupWebSocket = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }

        ws = createFastApiWebSocket();
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('Exercise WebSocket Connected');
          if (exerciseType) {
            ws.send(JSON.stringify({ exerciseType }));
          }
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.rep_count !== undefined) {
              setRepCount(data.rep_count);
            }
            if (data.overall_accuracy !== undefined) {
              setAccuracy(data.overall_accuracy);
            }
            if (data.image) {
              setExerciseFrame(`data:image/jpeg;base64,${data.image}`);
            }
          } catch (error) {
            console.error('Error parsing exercise data:', error);
          }
        };

        const sendFrame = () => {
          if (ws?.readyState === WebSocket.OPEN && videoRef.current && canvasRef.current) {
            const ctx = canvasRef.current.getContext('2d');
            if (!ctx) return;

            // 캔버스 크기 설정
            canvasRef.current.width = videoRef.current.videoWidth;
            canvasRef.current.height = videoRef.current.videoHeight;
            
            ctx.drawImage(
              videoRef.current,
              0,
              0,
              canvasRef.current.width,
              canvasRef.current.height
            );

            // 이미지 품질만 약간 낮춤 (0.8)
            const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.8);
            const base64Image = dataUrl.split(',')[1];
            
            ws.send(JSON.stringify({ frame: base64Image }));
          }
        };

        // 프레임 전송 간격을 약간만 늘림 (60fps → 30fps)
        frameIntervalRef.current = setInterval(sendFrame, 33);

      } catch (error) {
        console.error('Error setting up webcam:', error);
      }
    };

    setupWebSocket();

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
    setRepCount,
    videoRef,
    canvasRef,
    wsRef,
  };
};

export default useWebcam;