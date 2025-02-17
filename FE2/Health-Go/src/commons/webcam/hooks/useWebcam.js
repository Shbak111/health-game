import { useState, useRef, useEffect } from 'react';
import { createFastApiWebSocket } from '../../api/api';

export const useWebcam = (exerciseType) => {
  const [exerciseFrame, setExerciseFrame] = useState(null);
  const [accuracy, setAccuracy] = useState(0);
  const [repCount, setRepCount] = useState(0);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const wsRef = useRef(null);

  useEffect(() => {
    navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      .then((stream) => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      })
      .catch((err) => console.error("Error accessing webcam: ", err));

    const ws = createFastApiWebSocket();
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("Exercise WebSocket Connected");
      if (exerciseType) {
        ws.send(JSON.stringify({ exerciseType }));
      }
    };

    const sendFrame = () => {
      if (ws.readyState === WebSocket.OPEN && videoRef.current && canvasRef.current) {
        const ctx = canvasRef.current.getContext("2d");
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;
        ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
        const dataUrl = canvasRef.current.toDataURL("image/jpeg");
        const base64Image = dataUrl.split(",")[1];
        ws.send(JSON.stringify({ frame: base64Image }));
      }
    };

    const frameInterval = setInterval(sendFrame, 66);

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setRepCount(data.rep_count || 0);
        setAccuracy(data.overall_accuracy || 0);
        if (data.image) {
          setExerciseFrame(`data:image/jpeg;base64,${data.image}`);
        }
      } catch (error) {
        console.error("Error parsing exercise data:", error);
      }
    };

    return () => {
      clearInterval(frameInterval);
      if (ws) ws.close();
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