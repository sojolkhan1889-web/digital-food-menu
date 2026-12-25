export const company = 'Phone Menu'
export const owner = 'Md Jahidul Islam Shajal'
export const website = 'https://phonemenu.online'
export const billingEmail = 'Support@phonemenu.online'
export const orderFeeLimit = 'US$0.80'
export const email = 'contact@Phonemenu.online'
export const office = '341/5-A Basundhara R/A, K-Block, Dhaka 1229, Bangladesh'
export const phone = '+880 185438-6847'
const message = 'Hi, I am very much interested about Phone Menu Service, And I want to know more about your service for joining phone menu platform, Please Let me know, Thank You.'
export const whatsapp = 'https://wa.me/' + phone.replace(/\D/g, '') + '?text=' + encodeURIComponent(message)
export const demo = 'https://phonemenu.online/monekybhai/'
export const policies = {
  '/terms': 'Terms & Conditions',
  '/refund-policy': 'Refund & Cancellation Policy',
  '/privacy-policy': 'Privacy Policy',
}

export const pages = {
  '': '3D Digital Menus for Restaurants',
  '/pricing': 'Pricing',
  '/contact': 'Contact Us',
  ...policies,
}
export const pageTitle = path => pages[path] + ' | Phone Menu'
export const pageDescription = path => path ? pages[path] + ' for Phone Menu restaurant software.' :
  'Turn your restaurant menu into a website with 3D dishes, QR table ordering, payment tracking and social offers. Free registration and a flat fee per order on the order-based plan.'
