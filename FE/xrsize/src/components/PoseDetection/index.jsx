import React, { useEffect, useRef } from 'react';
import { Pose, POSE_CONNECTIONS } from '@mediapipe/pose';
import { Camera } from '@mediapipe/camera_utils';
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils';
import './styles.css';

// const socket = new WebSocket('ws://localhost:8080/pose');

function PoseDetection() {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);

    useEffect(() => {
        if (!videoRef.current || !canvasRef.current) return;

        const pose = new Pose({
            locateFile: (file) => {
                return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;
            }
        });

        pose.setOptions({
            modelComplexity: 2, // 0~2 설정 가능, 숫자가 커질수록 정확도, 부하 증가
            smoothLandmarks: true,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
        });

        pose.onResults((results) => {
            const canvasCtx = canvasRef.current.getContext('2d');
            canvasCtx.save();
            canvasCtx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

            // 비디오 프레임 그리기
            canvasCtx.drawImage(results.image, 0, 0, canvasRef.current.width, canvasRef.current.height);

            if (results.poseLandmarks) {
                // 연결선 그리기 (스켈레톤)
                drawConnectors(canvasCtx, results.poseLandmarks, POSE_CONNECTIONS, {
                    color: '#00FF00',
                    lineWidth: 2
                });

                // 키포인트 그리기
                drawLandmarks(canvasCtx, results.poseLandmarks, {
                    color: '#FF0000',
                    lineWidth: 1,
                    radius: 5,
                    visibilityMin: 0.65
                });

                // 각 키포인트의 번호 표시
                results.poseLandmarks.forEach((landmark, index) => {
                    canvasCtx.fillStyle = '#FFFFFF';
                    canvasCtx.font = '12px Arial';
                    canvasCtx.fillText(index.toString(),
                        landmark.x * canvasRef.current.width,
                        landmark.y * canvasRef.current.height);
                });

                console.log("Detected landmarks:", results.poseLandmarks);
            }

            canvasCtx.restore();
        });

        const camera = new Camera(videoRef.current, {
            onFrame: async () => {
                await pose.send({ image: videoRef.current });
            },
            width: 640,
            height: 480
        });

        camera.start();

        return () => {
            camera.stop();
            // socket.close();
        };
    }, []);

    return (
        <div className="pose-detection">
            <video
                ref={videoRef}
                style={{ display: 'none' }}
            />
            <canvas
                ref={canvasRef}
                className="output-canvas"
                width="640"
                height="480"
            />
        </div>
    );
}

export default PoseDetection;