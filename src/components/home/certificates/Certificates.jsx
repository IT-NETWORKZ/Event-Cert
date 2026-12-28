import React, { useState } from 'react';
import './Certificates.css';

// Explicit local images (update the extension/path if your files use .jpg, .webp, etc.)
import certImg1 from '../../../assets/img/EventCert_02_Wedding_Anniversary.jpg';
import certImg2 from '../../../assets/img/EventCert_01_Wedding_Invitation.jpg';
import certImg3 from '../../../assets/img/EventCert_04_Sangeet_Night.jpg';
import certImg4 from '../../../assets/img/EventCert_06_Haldi_Ceremony.jpg';
import certImg5 from '../../../assets/img/EventCert_05_Mehendi_Ceremony.jpg';
import certImg6 from '../../../assets/img/EventCert_09_Baby_Shower.jpg';
import certImg7 from '../../../assets/img/EventCert_08_Birthday_Party.jpg';
import certImg8 from '../../../assets/img/EventCert_Highlight_16_Christmas.jpg';
import certImg9 from '../../../assets/img/EventCert_10_Womens_Day.jpg';
import certImg10 from '../../../assets/img/EventCert_07_Griha_Pravesh.jpg';

const categories = [
  {
    title: "Wedding & Anniversary",
    subtitle: "(Invitation Cards)",
    items: [
      { id: 1, name: "Wedding Anniversary", image: certImg1 },
      { id: 3, name: "Wedding Reception", image: certImg2 }
    ]
  },
  {
    title: "Pre-Wedding Ceremonies",
    subtitle: "(Invitation Cards)",
    items: [
      { id: 6, name: "Sangeet Ceremony", image: certImg3 },
      { id: 8, name: "Haldi Ceremony", image: certImg4 }
    ]
  },
  {
    title: "Traditional Ceremonies",
    subtitle: "(Invitation Cards)",
    items: [
      { id: 10, name: "Mehendi Ceremony", image: certImg5 },
      { id: 9, name: "Baby Shower", image: certImg6 }
    ]
  },
  {
    title: "Party Invitations",
    subtitle: "(Invitation Cards)",
    items: [
      { id: 5, name: "Birthday Party", image: certImg7 },
      { id: 2, name: "Christmas Party", image: certImg8 }
    ]
  },
  {
    title: "Special Occasions",
    subtitle: "(Invitation Cards)",
    items: [
      { id: 7, name: "Women's Day", image: certImg9 },
      { id: 4, name: "Housewarming", image: certImg10 }
    ]
  }
];

const Certificates = () => {
  const [failed, setFailed] = useState({}); // ids whose image is missing or broken
  const [loaded, setLoaded] = useState({}); // ids whose image finished loading

  return (
    <section className="certificates-section py-4">
      <div className="container-fluid px-4">

        {/* Heading matched exactly to About Layout */}
        <div className="row mb-5">
          <div className="col-12 text-center">
            <h2 className="section-main-title">
              Cards
              <span className="highlight">
                &
              </span>
              Certificates
            </h2>
            <div className="title-line"></div>
          </div>
        </div>

        {/* 5-Column Grid Layout */}
        <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-5 g-4 justify-content-center">
          {categories.map((category, index) => (
            <div key={index} className="col category-column">
              {/* Category Subheadings */}
              <div className="category-header">
                <h5 className="category-title mb-0">{category.title}</h5>
                <small className="category-subtitle">{category.subtitle}</small>
              </div>

              {/* Cards Stack - every card has the same size */}
              <div className="cert-stack">
                {category.items.map((item) => (
                  <div key={item.id} className="cert-card">
                    <div className="cert-media">
                      {failed[item.id] ? (
                        <span className="cert-placeholder">Image not available</span>
                      ) : (
                        <img
                          src={item.image}
                          alt={item.name}
                          loading="lazy"
                          className={`cert-image ${loaded[item.id] ? 'is-loaded' : ''}`}
                          onLoad={() => setLoaded((p) => ({ ...p, [item.id]: true }))}
                          onError={() => setFailed((p) => ({ ...p, [item.id]: true }))}
                        />
                      )}
                    </div>

                    <div className="cert-footer">
                      <span className="card-item-name">{item.name}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

    </section>
  );
};

export default Certificates;

// import React, { useState } from 'react';
// import './Certificates.css';
// import { getCertificateImageUrl } from '../../../api/homeService'; // adjust path if your services folder is elsewhere

// // Images are fetched from the live folder (/home/rimg -> 1.png, 2.png ...) through homeService
// const categories = [
//   {
//     title: "Wedding & Anniversary",
//     subtitle: "(Invitation Cards)",
//     items: [
//       { id: 1, name: "Wedding Anniversary", image: getCertificateImageUrl(1) },
//       { id: 3, name: "Wedding Reception", image: getCertificateImageUrl(3) }
//     ]
//   },
//   {
//     title: "Pre-Wedding Ceremonies",
//     subtitle: "(Invitation Cards)",
//     items: [
//       { id: 6, name: "Sangeet Ceremony", image: getCertificateImageUrl(6) },
//       { id: 8, name: "Haldi Ceremony", image: getCertificateImageUrl(8) }
//     ]
//   },
//   {
//     title: "Traditional Ceremonies",
//     subtitle: "(Invitation Cards)",
//     items: [
//       { id: 10, name: "Mehendi Ceremony", image: getCertificateImageUrl(10) },
//       { id: 9, name: "Naming Ceremony", image: getCertificateImageUrl(9) }
//     ]
//   },
//   {
//     title: "Party Invitations",
//     subtitle: "(Invitation Cards)",
//     items: [
//       { id: 5, name: "Birthday Party", image: getCertificateImageUrl(5) },
//       { id: 2, name: "Christmas Party", image: getCertificateImageUrl(2) }
//     ]
//   },
//   {
//     title: "Special Occasions",
//     subtitle: "(Invitation Cards)",
//     items: [
//       { id: 7, name: "Women's Day", image: getCertificateImageUrl(7) },
//       { id: 4, name: "Housewarming", image: getCertificateImageUrl(4) }
//     ]
//   }
// ];

// const Certificates = () => {
//   const [failed, setFailed] = useState({}); // ids whose image is missing on the server
//   const [loaded, setLoaded] = useState({}); // ids whose image finished loading

//   return (
//     <section className="certificates-section py-4">
//       <div className="container-fluid px-4">

//         {/* Heading matched exactly to About Layout */}
//         <div className="row mb-5">
//           <div className="col-12 text-center">
//             <h2 className="section-main-title">
//               Cards
//               <span className="highlight">
//                 &
//               </span>
//               Certificates
//             </h2>
//             <div className="title-line"></div>
//           </div>
//         </div>

//         {/* 5-Column Grid Layout */}
//         <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 row-cols-xl-5 g-4 justify-content-center">
//           {categories.map((category, index) => (
//             <div key={index} className="col category-column">
//               {/* Category Subheadings */}
//               <div className="category-header">
//                 <h5 className="category-title mb-0">{category.title}</h5>
//                 <small className="category-subtitle">{category.subtitle}</small>
//               </div>

//               {/* Cards Stack - every card has the same size */}
//               <div className="cert-stack">
//                 {category.items.map((item) => (
//                   <div key={item.id} className="cert-card">
//                     <div className="cert-media">
//                       {failed[item.id] ? (
//                         <span className="cert-placeholder">Image not available</span>
//                       ) : (
//                         <img
//                           src={item.image}
//                           alt={item.name}
//                           loading="lazy"
//                           className={`cert-image ${loaded[item.id] ? 'is-loaded' : ''}`}
//                           onLoad={() => setLoaded((p) => ({ ...p, [item.id]: true }))}
//                           onError={() => setFailed((p) => ({ ...p, [item.id]: true }))}
//                         />
//                       )}
//                     </div>

//                     <div className="cert-footer">
//                       <span className="card-item-name">{item.name}</span>
//                     </div>
//                   </div>
//                 ))}
//               </div>
//             </div>
//           ))}
//         </div>
//       </div>

//     </section>
//   );
// };

// export default Certificates;