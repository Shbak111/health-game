import { Link } from "react-router-dom";
// import dummy from '../../assets/data/dummy.json';

// const users = dummy.users;


const MainPage = () => {
  return (
    <div className="mainpage">
      <img
        src="../../src/assets/images/logo.png"
        alt="logo"
        className="logo-image"
      />
      
      {/* <h1>{users[0].name}</h1> */}

      <Link to="/single">
        <button className="single-button">싱글 플레이</button>
      </Link>

      <Link to="/multi">
        <button className="multi-button">멀티 플레이</button>
      </Link>

      <Link to="/ranking">
        <button className="ranking-button">랭킹 보기</button>
      </Link>

    </div>
  )
}

export default MainPage;