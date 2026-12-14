import { motion } from 'framer-motion'
import { Activity, ArrowRight, HeartPulse, ShieldCheck, Stethoscope } from 'lucide-react'
import { Link } from 'react-router-dom'

function DoctorHero() {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="doctor-hero"
    >
      <div className="doctor-hero-main">
        <div className="doctor-hero-copy">
          <div className="doctor-hero-kicker">
            <Stethoscope size={14} aria-hidden="true" />
            <span>Trusted care</span>
          </div>
          <h1>সঠিক চিকিৎসক খুঁজে নিন</h1>
          <p className="doctor-hero-english">Find the Right Doctor</p>
          <p className="doctor-hero-description">
            আপনার প্রয়োজন অনুযায়ী বিশেষজ্ঞ চিকিৎসক ও স্বাস্থ্যসেবা প্রদানকারী খুঁজে নিন। Discover healthcare providers by specialty, location and hospital.
          </p>
        </div>

        <div className="doctor-hero-trust">
          <div className="doctor-hero-trust-item">
            <span className="doctor-hero-trust-icon"><Stethoscope size={17} aria-hidden="true" /></span>
            <span><strong>Specialists</strong><small>Trusted care pathways</small></span>
          </div>
          <div className="doctor-hero-trust-item">
            <span className="doctor-hero-trust-icon"><HeartPulse size={17} aria-hidden="true" /></span>
            <span><strong>Reviewed care</strong><small>Profiles checked before publication</small></span>
          </div>
          <div className="doctor-hero-trust-item">
            <span className="doctor-hero-trust-icon"><ShieldCheck size={17} aria-hidden="true" /></span>
            <span><strong>Verified trust</strong><small>Credential review by administrators</small></span>
          </div>
        </div>
      </div>

      <div className="doctor-hero-actions">
        <Link to="/doctors" className="doctor-hero-primary">
          <span>Find doctors</span>
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
        <Link to="/providers" className="doctor-hero-secondary">
          Provider directory
        </Link>
        <Link to="/emergency" className="doctor-hero-emergency">
          Need emergency care
        </Link>
        <div className="doctor-hero-status">
          <Activity size={14} aria-hidden="true" />
          <span>Verified directory</span>
        </div>
      </div>
    </motion.section>
  )
}

export default DoctorHero
