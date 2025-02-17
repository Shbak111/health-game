import React from 'react';
import './WebcamView.css';

const WebcamView = ({ exerciseFrame, className, showLabel = true }) => {
  return (
    <div className={`webcam-container ${className || ''}`}>
      {exerciseFrame ? (
        <img
          src={exerciseFrame}
          alt="Exercise Analysis"
          className="webcam-view"
        />
      ) : (
        <p>웹캠 데이터를 가져오는 중...</p>
      )}
      {showLabel && <p className="webcam-label">운동 분석 화면</p>}
    </div>
  );
};

export default WebcamView;