"use client";
import Image from 'next/image';
import { useState } from 'react';
import { equipment } from '@/lib/equipment';

export function EquipmentShowcase({ className = "section container", title = "Meet the equipment.", id }: { className?: string; title?: string; id?: string }) {
  const [filter, setFilter] = useState('All');
  const filters = ['All', 'Gel Blasters', 'Air Rifles', 'CO₂ Air Pistols'];
  const visible = equipment.filter(item => filter === 'All' || (filter === 'Air Rifles' ? item.category.includes('Air Rifles') : item.category === filter));
  return <section id={id} className={`${className} equipment-section`} aria-labelledby="equipment-title">
    <div className="section-heading">
      <div><span className="eyebrow">PRECISION. PERSONALITY. YOUR PICK.</span><h2 id="equipment-title">{title}</h2><p>From gel blasters to precision air-powered models, find your next challenge.</p></div>
    </div>
    <div className="equipment-filters" aria-label="Filter equipment">{filters.map(value => <button type="button" key={value} aria-pressed={value === filter} onClick={() => setFilter(value)}>{value}</button>)}</div>
    <div className="equipment-grid">{visible.map(item => <article key={item.slug} className="equipment-card">
      <div className="equipment-card-image"><Image src={item.image} alt={`Illustrative studio visualization of ${item.name}, ${item.category.toLowerCase()}`} width={1536} height={1024} loading="lazy" sizes="(max-width: 600px) calc(100vw - 40px), (max-width: 1000px) 45vw, 25vw" /></div>
      <div className="equipment-card-copy"><span>{item.category}</span><h3>{item.name}</h3><p>{item.detail}</p></div>
    </article>)}</div>
    <p className="equipment-note">Illustrative equipment visuals. Confirm model availability with the venue before your visit.</p>
  </section>;
}
