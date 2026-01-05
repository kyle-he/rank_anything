import { Link } from 'react-router-dom';

function Header() {
  return (
    <header className="w-full mb-2 pt-8">
      <div className="max-w-2xl mx-auto px-5 sm:px-6 py-4">
        <Link to="/create" className="text-header text-black no-underline hover:opacity-80 block mb-2">
          Rank Anything
        </Link>
        <div className="border-t border-black"></div>
        <div className="border-t border-black mt-1"></div>
      </div>
    </header>
  );
}

export default Header;
