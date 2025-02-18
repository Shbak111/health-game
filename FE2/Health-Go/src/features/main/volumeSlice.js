import { createSlice } from "@reduxjs/toolkit";
import BattleBGM from '../../assets/audio/game/BattleBGM_InGame.mp3';

const bgmSound = new Audio(BattleBGM);
bgmSound.loop = true; // 배경음악 반복재생

const initialState = {
  volume: 50, // 기본 볼륨 50%
  bgmSound: bgmSound, // 배경음악 객체체
  isPlaying: false, // 재생 상태 추가
};

const volumeSlice = createSlice({
  name: "volume",
  initialState,
  reducers: {
    setVolume: (state, action) => {
      state.volume = action.payload;
      state.bgmSound.volume = action.payload / 100;
    },
    playBGM: (state) => {
      if (!state.isPlaying) {
        state.bgmSound.currentTime = 0;  // 시작 위치 초기화
        state.bgmSound.play();
        state.isPlaying = true;
      }
    },
    pauseBGM: (state) => {
      state.bgmSound.pause();
      state.isPlaying = false;
    },
  },
});

export const { setVolume, playBGM, pauseBGM } = volumeSlice.actions;
export default volumeSlice.reducer;
