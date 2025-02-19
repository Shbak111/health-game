import { useState, useRef, useEffect } from 'react';
import { createFastApiWebSocket } from '../../api/api';

export const useWebcam = (exerciseType) => {
  const [exerciseFrame, setExerciseFrame] = useState(null);
  const [accuracy, setAccuracy] = useState(0);
  const [repCount, setRepCount] = useState(0);
  const [isResetting, setIsResetting] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const wsRef = useRef(null);
  const frameIntervalRef = useRef(null);

  // WebSocket 설정을 위한 별도의 useEffect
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
            if (data.type === "reset_complete") {
              setIsResetting(false);
              return;
            }

            if (!isResetting) {
              setRepCount((prev) => data.rep_count || prev);
              setAccuracy((prev) => data.overall_accuracy || prev);
              if (data.image) {
                setExerciseFrame(`data:image/jpeg;base64,${data.image}`);
              }
            }
          } catch (error) {
            console.error('Error parsing exercise data:', error);
          }
        };

        const sendFrame = () => {
          if (
            ws?.readyState === WebSocket.OPEN &&
            videoRef.current &&
            canvasRef.current
          ) {
            const ctx = canvasRef.current.getContext('2d');
            if (!ctx) return;

            canvasRef.current.width = videoRef.current.videoWidth;
            canvasRef.current.height = videoRef.current.videoHeight;
            ctx.drawImage(
              videoRef.current,
              0,
              0,
              canvasRef.current.width,
              canvasRef.current.height
            );
            const dataUrl = canvasRef.current.toDataURL('image/jpeg');
            const base64Image = dataUrl.split(',')[1];
            ws.send(JSON.stringify({ frame: base64Image }));
          }
        };

        frameIntervalRef.current = setInterval(sendFrame, 66);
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
        videoRef.current.srcObject.getTracks().forEach((track) => track.stop());
      }
    };
  }, []); // WebSocket 설정은 한 번만 실행

  // exerciseType이 변경될 때만 실행되는 별도의 useEffect
  useEffect(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN && exerciseType) {
      setIsResetting(true);
      setRepCount(0);
      wsRef.current.send(JSON.stringify({ exerciseType }));
    }
  }, [exerciseType]);

  return {
    exerciseFrame,
    accuracy,
    repCount,
    setRepCount,
    videoRef,
    canvasRef,
    wsRef,
    isResetting
  };
};

export default useWebcam;