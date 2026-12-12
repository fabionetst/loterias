export interface ConcursoLotofacil {
    concurso: number;
    data: string;
    dezenas: number[];
}

export type StatusSincronizacao = 'atualizado' | 'sincronizado' | 'offline';

export interface ResultadoCarga {
    ultimoConcurso: ConcursoLotofacil | null;
    totalConcursos: number;
    novosAdicionados: number;
    status: StatusSincronizacao;
}