// The five reference images, exactly as they already sit in public/assets.
const BASE = (import.meta.env && import.meta.env.BASE_URL) || '/';
const B = BASE + 'assets/';

export const IMG = {
  arches: B + 'RX2cmBmN0K8ByroHJDNcqg8ClTOr8V_jGDd-J4UFPWD6aZ00lZCd0xbOVyE7DojuXWWIyMgmngwrDFuXRpVC4EncI0wLy4tVX57BGaWhiscW2lenDoFZ9M_9611hWygFhIK9-L02b-75aVAIMQ4KMbrkWIkDkXoXDdsprH21_SDN-VSSwEjBfsFZJvy8B4vE.jpeg',
  ruinedArch: B + 'kKHEviMNGKlkbVbobGFLYUo6qAKTlX_NSmDLR4bIBXBR-lW7AESkb8gJYncz7_ydVnH6oTrg8hYLjJtyUglq6tQymPFvL0ArOe3M0XbTrvjz06x-DtNpRj0IXU_xgwyQn1ftg9FQi9t4DoSvWqFO1WZWuG8pHMojA6NAldup5P__u5ZHBKAH9_e2gWrKn3mx.jpeg',
  gardenDoor: B + 'gRDuTEMEpdY-3oZ2QuN4_Dhip6ZSnz36PL-WSgHBEjy1ViIacSBYr47yrXIGihsh6npyxiJ24wmDXb01KltJLIrok2da7yMMUoNq1384Fq20mlzwfoAh2tnYV17L4_tsebWmo0Xft2SBVeREo5MMjIdJJVljz64uAdxmENoO6hqfQLy2hVCQwLV_IPypOSR2.jpeg',
  dragon: B + 'COPMUPzRauQ7W_ckSuzu9tUcUbtrm1X1bJYwOWuvU5Zoi7KmXmeHEXR2IAD-bBp8uCTtOSJ1Ig3XgiAn7DPsaqRnS07TCn0TKHkt3hUrNLnGrYgeQBmJi20JnKebORu_ium-DzA6jfX--VN_50B7WambybuvBBYYlXpYZlTOff-SOVNMcal3xCIaEpWFEzWY.jpeg',
  fairySeated: B + '0482677e-8158-428a-bb74-2f212a908fca.png',
};

export const SPRITE = name => BASE + 'assets/sprites/' + name;
