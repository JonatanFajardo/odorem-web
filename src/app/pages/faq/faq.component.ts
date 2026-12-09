import { Component } from '@angular/core';
import { FAQDto } from 'src/app/models/faq-model';
import { FaqService } from 'src/app/services/faq.service';

@Component({
  selector: 'app-faq',
  templateUrl: './faq.component.html',
  styleUrls: ['./faq.component.scss'],
})
export class FaqComponent {
  Listadofaq: FAQDto[] = [];
  termino = '';
  cargando = true;
  error = false;

  constructor(private faqService: FaqService) {
    this.ObtenerFaq();
  }

  ObtenerFaq() {
    this.cargando = true;
    this.error = false;
    this.faqService.ObtenerFaq().subscribe({
      next: (data: FAQDto[]) => {
        this.Listadofaq = (data ?? []).filter((f) => f?.pregunta?.trim());
        this.cargando = false;
      },
      error: () => {
        this.cargando = false;
        this.error = true;
      },
    });
  }

  /** Preguntas que contienen el texto buscado (en la pregunta o la respuesta), sin distinguir tildes. */
  get filtradas(): FAQDto[] {
    const t = this.normalizar(this.termino);
    if (!t) {
      return this.Listadofaq;
    }
    return this.Listadofaq.filter((f) => this.normalizar(f.pregunta + ' ' + f.respuesta).includes(t));
  }

  porPregunta(_: number, f: FAQDto): string {
    return f.pregunta;
  }

  private normalizar(texto: string): string {
    return (texto ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }
}
