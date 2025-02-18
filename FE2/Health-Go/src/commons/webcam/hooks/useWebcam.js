import { useState, useRef, useEffect } from 'react';
import { createFastApiWebSocket } from '../../api/api';

export const useWebcam = (exerciseType) => {
  const [exerciseFrame, setExerciseFrame] = useState(null);
  const [accuracy, setAccuracy] = useState(0);
  const [repCount, setRepCount] = useState(0);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const wsRef = useRef(null);
  const frameRequestRef = useRef(null);
  const lastFrameTimeRef = useRef(0);
  const processingFrameRef = useRef(false);

  useEffect(() => {
    let ws = null;
    const FPS = 15; // 프레임 레이트 제한
    const FRAME_INTERVAL = 1000 / FPS;

    const setupWebSocket = async () => {
      try {
        // 웹캠 설정 최적화
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: FPS }
          },
          audio: false,
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();

          // 캔버스 초기 설정
          if (canvasRef.current) {
            canvasRef.current.width = 640;
            canvasRef.current.height = 480;
          }
        }

        // WebSocket 설정
        ws = createFastApiWebSocket();
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('Exercise WebSocket Connected');
          if (exerciseType) {
            ws.send(JSON.stringify({ exerciseType }));
          }
        };

        // 메시지 처리 최적화
        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            
            // 배치 업데이트를 위해 setState 호출 최소화
            const updates = {};
            if (data.rep_count !== undefined) updates.repCount = data.rep_count;
            if (data.overall_accuracy !== undefined) updates.accuracy = data.overall_accuracy;
            if (data.image) updates.frame = `data:image/jpeg;base64,${data.image}`;

            // 상태 일괄 업데이트
            if (Object.keys(updates).length > 0) {
              requestAnimationFrame(() => {
                if (updates.repCount !== undefined) setRepCount(updates.repCount);
                if (updates.accuracy !== undefined) setAccuracy(updates.accuracy);
                if (updates.frame) setExerciseFrame(updates.frame);
              });
            }
          } catch (error) {
            console.error('Error parsing exercise data:', error);
          }
        };

        // 프레임 전송 최적화
        const sendFrame = async (timestamp) => {
          if (!processingFrameRef.current && 
              ws?.readyState === WebSocket.OPEN &&
              videoRef.current &&
              canvasRef.current) {

            // 프레임 레이트 제어
            const elapsed = timestamp - lastFrameTimeRef.current;
            if (elapsed < FRAME_INTERVAL) {
              frameRequestRef.current = requestAnimationFrame(sendFrame);
              return;
            }

            processingFrameRef.current = true;
            lastFrameTimeRef.current = timestamp;

            try {
              const ctx = canvasRef.current.getContext('2d', { 
                alpha: false,
                desynchronized: true
              });
              
              if (!ctx) return;

              // 이미지 처리 최적화
              ctx.drawImage(
                videoRef.current,
                0,
                0,
                canvasRef.current.width,
                canvasRef.current.height
              );

              // 이미지 압축 및 품질 조정
              const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.7);
              const base64Image = dataUrl.split(',')[1];
              
              ws.send(JSON.stringify({ frame: base64Image }));
            } catch (error) {
              console.error('Frame processing error:', error);
            } finally {
              processingFrameRef.current = false;
            }
          }

          frameRequestRef.current = requestAnimationFrame(sendFrame);
        };

        // 프레임 전송 시작
        frameRequestRef.current = requestAnimationFrame(sendFrame);

      } catch (error) {
        console.error('Error setting up webcam:', error);
      }
    };

    setupWebSocket();

    // 정리 함수 최적화
    return () => {
      // 프레임 전송 중지
      if (frameRequestRef.current) {
        cancelAnimationFrame(frameRequestRef.current);
        frameRequestRef.current = null;
      }

      // WebSocket 연결 종료
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      // 비디오 스트림 정리
      if (videoRef.current?.srcObject) {
        const tracks = videoRef.current.srcObject.getTracks();
        tracks.forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }

      // 참조 초기화
      processingFrameRef.current = false;
      lastFrameTimeRef.current = 0;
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