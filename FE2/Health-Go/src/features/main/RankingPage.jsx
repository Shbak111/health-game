import './RankingPage.css';
import BackButton from '../../commons/button/BackButton';
import dummy from '../../assets/data/dummy.json';
import { useState } from 'react';

const challengeRankingData = dummy.challengeRankingData
const multiplayRankingData = dummy.multiplayRankingData

const RankingPage = () => {

  // 점수를 기준으로 내림차순 정렬 후 rank 부여
  // sort : 내림차순 정렬
  // map : 정렬 후 순위 부여
  const challengeRanking = challengeRankingData
    .sort((a, b) => b.score - a.score)
    .map((player, index) => ({ rank: index + 1, ...player }));

  const multiplayerRanking = multiplayRankingData
    .sort((a, b) => b.wins - a.wins)
    .map((player, index) => ({ rank: index + 1, ...player }));

  const [challengePage, setChallengePage] = useState(0);
  const [multiplayerPage, setMultiplayerPage] = useState(0);

  // 한 페이지 당 나오는 랭킹 개수
  const itemsPerPage = 5;

  // 전체 페이지 개수
  const challengeTotalPages = Math.ceil(challengeRanking.length / itemsPerPage);
  const multiplayerTotalPages = Math.ceil(multiplayerRanking.length / itemsPerPage);


  // 페이지에 보여지는 랭킹 인덱스
  const challengeDisplayed = challengeRanking.slice(
    challengePage * itemsPerPage,
    (challengePage + 1) * itemsPerPage
  );

  const multiplayerDisplayed = multiplayerRanking.slice(
    multiplayerPage * itemsPerPage,
    (multiplayerPage + 1) * itemsPerPage
  );

  return (
    <div className="rankingpage-container">
      <BackButton
        locate="main"
      />
      <div className="ranking-title">
        <p>랭킹</p>
      </div>
      <div className="ranking-tables">
        {/* 챌린지 모드 랭킹 */}
        <div className="ranking-section">
          <h2>챌린지 모드</h2>
          <table>
            <thead>
              <tr>
                <th>순위</th>
                <th>닉네임</th>
                <th>누적 딜량</th>
              </tr>
            </thead>
            <tbody>
              {challengeDisplayed.map((player) => (
                <tr key={player.rank}>
                  <td>{player.rank}</td>
                  <td>{player.name}</td>
                  <td>{player.score.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pagination">
            <button 
              onClick={() => setChallengePage((prev) => Math.max(prev - 1, 0))} 
              disabled={challengePage === 0}
            >
              ◀
            </button>
            <span>{challengePage + 1} / {challengeTotalPages}</span>
            <button 
              onClick={() => setChallengePage((prev) => Math.min(prev + 1, challengeTotalPages - 1))} 
              disabled={challengePage === challengeTotalPages - 1}
            >
              ▶
            </button>
          </div>
        </div>

        {/* 멀티 플레이 랭킹 */}
        <div className="ranking-section">
          <h2>멀티 플레이</h2>
          <table>
            <thead>
              <tr>
                <th>순위</th>
                <th>닉네임</th>
                <th>승 수</th>
              </tr>
            </thead>
            <tbody>
              {multiplayerDisplayed.map((player) => (
                <tr key={player.rank}>
                  <td>{player.rank}</td>
                  <td>{player.name}</td>
                  <td>{player.wins}승</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="pagination">
            <button 
              onClick={() => setMultiplayerPage((prev) => Math.max(prev - 1, 0))} 
              disabled={multiplayerPage === 0}
            >
              ◀
            </button>
            <span>{multiplayerPage + 1} / {multiplayerTotalPages}</span>
            <button 
              onClick={() => setMultiplayerPage((prev) => Math.min(prev + 1, multiplayerTotalPages - 1))} 
              disabled={multiplayerPage === multiplayerTotalPages - 1}
            >
              ▶
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default RankingPage;